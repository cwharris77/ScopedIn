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
const REGEN_TASK_THRESHOLD = 3;
const CREDITS_PER_WEEK: Record<string, number> = { free: 7, pro: 30 };

/** RPC refresh_ai_credits_if_expired response shape. */
type RefreshCreditsResult =
  | { status: "ok"; credits_remaining: number; credits_reset_at: string }
  | { status: "db_failure"; message?: string };

/** RPC consume_ai_credit_and_save response shape. */
type ConsumeCreditsResult =
  | { status: "ok"; credits_remaining: number; credits_reset_at: string }
  | {
      status: "insufficient_credits";
      credits_remaining: 0;
      credits_reset_at: string;
    }
  | { status: "db_failure"; message?: string };

function creditsPayload(credits: number, resetAt: string) {
  return { credits_remaining: credits, credits_reset_at: resetAt };
}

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

    // Fetch credits (with reset logic)
    const { data: creditsRow, error: creditsError } = await supabase
      .from("ai_insights_credits")
      .select("credits, reset_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (creditsError) {
      console.error(
        "[analyze-tasks] Credits lookup error:",
        creditsError.message,
        creditsError,
      );
      return new Response(
        JSON.stringify({
          error: "Failed to load credits",
          detail: creditsError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    let credits = creditsRow?.credits ?? 0;
    let resetAt =
      creditsRow?.reset_at ??
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // Apply reset before enforcing: if no row or reset_at expired, refresh and use updated balance
    const resetAtDate = new Date(resetAt);
    const now = new Date();
    if (!creditsRow || resetAtDate <= now) {
      const { data: refreshData } = await supabase.rpc(
        "refresh_ai_credits_if_expired",
        {
          p_user_id: user.id,
          p_tier: tier,
        },
      );
      const refreshResult = refreshData as RefreshCreditsResult | null;
      if (refreshResult?.status === "ok") {
        credits = refreshResult.credits_remaining;
        resetAt = refreshResult.credits_reset_at;
      }
      // If refresh failed (db_failure), keep credits/resetAt as-is; gate may still block
    }

    // Load latest analysis (one row per user, most recent)
    const { data: latest, error: latestError } = await supabase
      .from("task_analyses")
      .select("*")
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

    const newTasksSince = latest
      ? completedCount - latest.completed_count
      : Infinity;
    const shouldRegen =
      forceRegen || !latest || newTasksSince >= REGEN_TASK_THRESHOLD;

    // Backend guard: never allow regen (including force) when out of credits
    if (shouldRegen && credits < 1) {
      if (latest) {
        return new Response(
          JSON.stringify({
            ...(latest.analysis as object),
            ...creditsPayload(0, resetAt),
          }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      return new Response(
        JSON.stringify({
          error_type: "OUT_OF_CREDITS",
          error: "Out of AI insight credits",
          credits_remaining: 0,
          credits_reset_at: resetAt,
        }),
        {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Serve latest analysis if no regen needed
    if (latest && !shouldRegen) {
      return new Response(
        JSON.stringify({
          ...(latest.analysis as object),
          ...creditsPayload(credits, resetAt),
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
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

    // Atomically: decrement credit + insert analysis in one transaction
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "consume_ai_credit_and_save",
      {
        p_user_id: user.id,
        p_tier: tier,
        p_completed_count: completedCount,
        p_analysis: analysisToSave,
        p_goals_snapshot: goalsSnapshot.length > 0 ? goalsSnapshot : null,
        p_milestones_hit: milestonesHit.length > 0 ? milestonesHit : null,
      },
    );

    const rpcResult = rpcData as ConsumeCreditsResult | null;
    const rpcStatus = rpcResult?.status;

    // Persistence failure: RPC client error or non-success status — do NOT return new analysis
    if (rpcError || rpcStatus !== "ok") {
      if (rpcError) {
        console.error("[analyze-tasks] RPC error:", rpcError.message, rpcError);
      }
      if (rpcStatus && rpcStatus !== "insufficient_credits") {
        console.error(
          "[analyze-tasks] RPC persistence failure:",
          rpcStatus,
          rpcResult,
        );
      }

      if (rpcStatus === "insufficient_credits") {
        // Concurrent request used the last credit while analysis was running
        console.warn(
          "[analyze-tasks] Credit race: out of credits after analysis completed",
        );
        const raceResetAt =
          rpcResult && "credits_reset_at" in rpcResult
            ? rpcResult.credits_reset_at
            : resetAt;
        if (latest) {
          return new Response(
            JSON.stringify({
              ...(latest.analysis as object),
              ...creditsPayload(0, raceResetAt),
            }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }
        return new Response(
          JSON.stringify({
            error_type: "OUT_OF_CREDITS",
            error: "Out of AI insight credits",
            credits_remaining: 0,
            credits_reset_at: raceResetAt,
          }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      // db_failure or rpcError: return prior analysis if available, else 5xx
      if (latest) {
        return new Response(
          JSON.stringify({
            ...(latest.analysis as object),
            ...creditsPayload(credits, resetAt),
          }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      return new Response(
        JSON.stringify({
          error_type: "SERVICE_UNAVAILABLE",
          error: "Failed to save AI analysis",
          detail:
            rpcError?.message ??
            (rpcResult && "message" in rpcResult
              ? rpcResult.message
              : rpcStatus),
          rpc_status: rpcStatus ?? "unknown",
        }),
        {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Success: persist checkpoints/milestones now that credit transaction succeeded
    if (pendingCheckpoints.length > 0 || pendingMilestones.length > 0) {
      saveCheckpointResults(supabase, { pendingCheckpoints, pendingMilestones }).catch(
        (err) => console.warn("[analyze-tasks] saveCheckpointResults failed:", err),
      );
    }

    // Success: analysis persisted, credit deducted (rpcResult is 'ok' variant here)
    const newCredits =
      rpcResult &&
      "credits_remaining" in rpcResult &&
      typeof rpcResult.credits_remaining === "number"
        ? rpcResult.credits_remaining
        : Math.max(0, credits - 1);
    const newResetAt =
      rpcResult && "credits_reset_at" in rpcResult
        ? rpcResult.credits_reset_at
        : resetAt;

    return new Response(
      JSON.stringify({
        ...analysisToSave,
        ...creditsPayload(newCredits, newResetAt),
      }),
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
