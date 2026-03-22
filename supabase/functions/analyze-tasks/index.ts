import { createClient } from "npm:@supabase/supabase-js@2";
import { extractBearerToken, isAnonKeyToken, isAnonymousUser } from "../_shared/auth.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { runRecipe } from "../_shared/llm.ts";
import { fetchRicherTaskData } from "./data.ts";
import {
  computeCheckpoints,
  fetchActiveGoals,
  saveCheckpointResults,
} from "./goals.ts";
import { buildInsights } from "./insights.ts";
import { narrateInsightsRecipe } from "./recipes.ts";

const TASK_MIN_FIRST = 5;
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const MIN_FORCE_REGEN_MS = 60 * 60 * 1000; // 1 hour cooldown on manual regen

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  console.log("[analyze-tasks] Function invoked");

  let forceRegen = false;
  try {
    if (
      req.method === "POST" &&
      req.headers.get("Content-Type")?.includes("application/json")
    ) {
      const body = await req.json().catch(() => ({}));
      forceRegen = body?.force_regen === true;
    }
  } catch {
    // ignore body parse errors
  }

  try {
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const token = extractBearerToken(req.headers.get("Authorization"));
    if (!token) {
      console.error("[analyze-tasks] Missing or invalid Authorization (expected Bearer JWT)");
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    if (isAnonKeyToken(token, anonKey)) {
      console.error(
        "[analyze-tasks] No user session — client sent anon key as Bearer (sign in required)",
      );
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          detail: "Sign in required. The app must call this function with a logged-in session.",
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const bearerHeader = `Bearer ${token}`;
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      anonKey,
      { global: { headers: { Authorization: bearerHeader } } },
    );
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      console.error(
        "[analyze-tasks] Auth failed:",
        userError?.message ?? "No user",
        userError,
      );
      return new Response(
        JSON.stringify({ error: "Unauthorized", detail: userError?.message }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (isAnonymousUser(user)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", detail: "Sign in to use AI insights." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Fetch user tier
    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("tier")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error(
        "[analyze-tasks] Failed to fetch user tier:",
        profileError.message,
        profileError,
      );
      return new Response(
        JSON.stringify({
          error: "Failed to load profile",
          detail: profileError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    const tier = profile?.tier ?? "free";
    // tier is read for potential future use (e.g. higher limits for pro)
    void tier;

    // Count completed tasks for this user
    const { count: completedCount, error: countError } = await supabase
      .from("tasks")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "completed");

    if (countError) {
      console.error(
        "[analyze-tasks] Failed to count tasks:",
        countError.message,
        countError,
      );
      return new Response(
        JSON.stringify({
          error: "Failed to count tasks",
          detail: countError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!completedCount || completedCount === 0) {
      console.log(
        "[analyze-tasks] No completed tasks, completedCount=",
        completedCount,
      );
      return new Response(
        JSON.stringify({ error: "No completed tasks to analyze" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (completedCount < TASK_MIN_FIRST) {
      return new Response(
        JSON.stringify({
          error: `Complete at least ${TASK_MIN_FIRST} tasks to unlock AI insights`,
          tasks_needed: TASK_MIN_FIRST - completedCount,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Staleness-based regen: regen if >24h old or forced
    const { data: latest, error: latestError } = await supabase
      .from("task_analyses")
      .select("id, analysis, completed_count, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestError) {
      console.error(
        "[analyze-tasks] Latest analysis lookup error:",
        latestError.message,
        latestError,
      );
      return new Response(
        JSON.stringify({
          error_type: "SERVICE_UNAVAILABLE",
          error: "Failed to load analysis",
          detail: latestError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const ageMs = latest?.created_at
      ? Date.now() - new Date(latest.created_at).getTime()
      : Infinity;
    const isStale = ageMs > STALE_AFTER_MS;
    const shouldRegen = forceRegen || !latest || isStale;

    const regenAvailableAt = latest?.created_at
      ? new Date(new Date(latest.created_at).getTime() + MIN_FORCE_REGEN_MS).toISOString()
      : undefined;

    if (!shouldRegen) {
      return new Response(
        JSON.stringify({ ...latest!.analysis, regen_available_at: regenAvailableAt }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Server backstop: block force regen within the 1h cooldown
    if (forceRegen && latest && ageMs < MIN_FORCE_REGEN_MS) {
      console.log("[analyze-tasks] Force regen blocked by server cooldown, ageMs=", ageMs);
      return new Response(
        JSON.stringify({ ...latest.analysis, regen_available_at: regenAvailableAt }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Richer fetch: project, tags, priority, time
    let richerData;
    try {
      richerData = await fetchRicherTaskData(supabase, user.id);
    } catch (dataErr) {
      console.error("[analyze-tasks] Failed to fetch task data:", dataErr);
      return new Response(
        JSON.stringify({
          error: "Failed to fetch task data",
          detail: dataErr instanceof Error ? dataErr.message : String(dataErr),
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (richerData.tasks.length === 0) {
      return new Response(
        JSON.stringify({ error: "No completed tasks to analyze" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const activeGoals = await fetchActiveGoals(supabase, user.id);

    const deterministicInsights = buildInsights({
      data: richerData,
      activeGoals,
    });

    const groqApiKey = Deno.env.get('GROQ_API_KEY') ?? '';
    let analysisToSave = deterministicInsights;
    if (groqApiKey) {
      try {
        const narrated = await runRecipe(
          narrateInsightsRecipe,
          { insights: deterministicInsights, data: richerData, activeGoals },
          groqApiKey,
        );
        narrated.has_patterns = deterministicInsights.has_patterns;
        analysisToSave = narrated;
      } catch (err) {
        console.warn('[analyze-tasks] Groq narration failed, using deterministic fallback:', err);
      }
    }

    // Compute checkpoints/milestones (reads only — no writes yet)
    let goalsSnapshot: unknown[] = [];
    let milestonesHit: string[] = [];
    let pendingCheckpoints: Awaited<ReturnType<typeof computeCheckpoints>>['pendingCheckpoints'] = [];
    let pendingMilestones: Awaited<ReturnType<typeof computeCheckpoints>>['pendingMilestones'] = [];
    if (activeGoals.length > 0) {
      try {
        const computed = await computeCheckpoints(supabase, user.id, activeGoals);
        goalsSnapshot = computed.goalsSnapshot;
        milestonesHit = computed.milestonesHit;
        pendingCheckpoints = computed.pendingCheckpoints;
        pendingMilestones = computed.pendingMilestones;
      } catch (goalsErr) {
        console.warn("[analyze-tasks] Checkpoint computation failed:", goalsErr);
      }
    }

    // Save analysis
    const { error: saveError } = await supabase
      .from("task_analyses")
      .insert({
        user_id: user.id,
        analysis: analysisToSave,
        completed_count: completedCount,
        goals_snapshot: goalsSnapshot.length > 0 ? goalsSnapshot : null,
        milestones_hit: milestonesHit.length > 0 ? milestonesHit : null,
      });

    const newRegenAvailableAt = new Date(Date.now() + MIN_FORCE_REGEN_MS).toISOString();

    if (saveError) {
      console.error("[analyze-tasks] Failed to save analysis:", saveError.message);
      // Return the analysis anyway — don't fail the user because of a save error
      return new Response(
        JSON.stringify({ ...analysisToSave, regen_available_at: newRegenAvailableAt }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Persist checkpoints/milestones now that analysis is saved
    if (pendingCheckpoints.length > 0 || pendingMilestones.length > 0) {
      saveCheckpointResults(supabase, { pendingCheckpoints, pendingMilestones }).catch(
        (err) => console.warn("[analyze-tasks] saveCheckpointResults failed:", err),
      );
    }

    return new Response(
      JSON.stringify({ ...analysisToSave, regen_available_at: newRegenAvailableAt }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    const errStack = error instanceof Error ? error.stack : undefined;
    console.error("[analyze-tasks] Uncaught error:", errMsg, errStack ?? error);
    return new Response(
      JSON.stringify({
        error_type: "SERVICE_UNAVAILABLE",
        error: "Internal server error",
        detail: errMsg,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
