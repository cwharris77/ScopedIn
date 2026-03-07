import { GoogleGenAI, Type } from 'npm:@google/genai';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';
import { fetchRicherTaskData } from './data.ts';
import {
  fetchActiveGoals,
  fetchRecentMilestones,
  computeAndSaveCheckpoints,
} from './goals.ts';
import { buildAnalysisPrompt, loadSystemPrompt } from './prompts.ts';

const TASK_MIN_FIRST = 5;
const REGEN_TASK_THRESHOLD = 3;
const CREDITS_PER_WEEK: Record<string, number> = { free: 7, pro: 30 };
const MODEL = 'gemini-2.0-flash';

/** RPC refresh_ai_credits_if_expired response shape. */
type RefreshCreditsResult =
  | { status: 'ok'; credits_remaining: number; credits_reset_at: string }
  | { status: 'db_failure'; message?: string };

/** RPC consume_ai_credit_and_save response shape. */
type ConsumeCreditsResult =
  | { status: 'ok'; credits_remaining: number; credits_reset_at: string }
  | { status: 'insufficient_credits'; credits_remaining: 0; credits_reset_at: string }
  | { status: 'db_failure'; message?: string };

function creditsPayload(credits: number, resetAt: string) {
  return { credits_remaining: credits, credits_reset_at: resetAt };
}

function classifyGeminiError(error: unknown): 'RATE_LIMITED' | 'SERVICE_UNAVAILABLE' {
  if (error instanceof Error) {
    const status = (error as any).status;
    const msg = error.message.toLowerCase();
    if (
      status === 429 ||
      msg.includes('quota') ||
      msg.includes('resource_exhausted') ||
      msg.includes('rate limit') ||
      msg.includes('429')
    ) {
      return 'RATE_LIMITED';
    }
  }
  return 'SERVICE_UNAVAILABLE';
}

/**
 * Attempts to recover valid JSON from a truncated Gemini response.
 * When the model repeats and hits maxOutputTokens, the JSON can be cut mid-string.
 */
function salvageTruncatedJson(text: string): Record<string, unknown> | null {
  const summaryStart = text.indexOf('"summary":');
  if (summaryStart < 0) return null;
  const valueStart = text.indexOf('"', summaryStart + 10) + 1;
  if (valueStart <= 0) return null;

  const summaryContent = text.substring(valueStart);
  const lastSentence = Math.max(
    summaryContent.lastIndexOf('. '),
    summaryContent.lastIndexOf('! '),
    summaryContent.lastIndexOf('? ')
  );
  const cut = lastSentence >= 0 ? valueStart + lastSentence + 1 : valueStart + Math.min(300, summaryContent.length);
  const truncated = text.substring(0, cut);
  const fixed = truncated + '", "insights": [], "recommendations": []}';
  try {
    return JSON.parse(fixed) as Record<string, unknown>;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  console.log('[analyze-tasks] Function invoked');

  let forceRegen = false;
  try {
    if (req.method === 'POST' && req.headers.get('Content-Type')?.includes('application/json')) {
      const body = await req.json().catch(() => ({}));
      forceRegen = body?.force_regen === true;
    }
  } catch {
    // ignore body parse errors
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('[analyze-tasks] Missing authorization header');
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      console.error('[analyze-tasks] Auth failed:', userError?.message ?? 'No user', userError);
      return new Response(JSON.stringify({ error: 'Unauthorized', detail: userError?.message }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch user tier
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('tier')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('[analyze-tasks] Failed to fetch user tier:', profileError.message, profileError);
      return new Response(
        JSON.stringify({ error: 'Failed to load profile', detail: profileError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const tier = profile?.tier ?? 'free';

    // Count completed tasks for this user
    const { count: completedCount, error: countError } = await supabase
      .from('tasks')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('status', 'completed');

    if (countError) {
      console.error('[analyze-tasks] Failed to count tasks:', countError.message, countError);
      return new Response(
        JSON.stringify({ error: 'Failed to count tasks', detail: countError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!completedCount || completedCount === 0) {
      console.log('[analyze-tasks] No completed tasks, completedCount=', completedCount);
      return new Response(JSON.stringify({ error: 'No completed tasks to analyze' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (completedCount < TASK_MIN_FIRST) {
      return new Response(
        JSON.stringify({
          error: `Complete at least ${TASK_MIN_FIRST} tasks to unlock AI insights`,
          tasks_needed: TASK_MIN_FIRST - completedCount,
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch credits (with reset logic)
    const { data: creditsRow, error: creditsError } = await supabase
      .from('ai_insights_credits')
      .select('credits, reset_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (creditsError) {
      console.error('[analyze-tasks] Credits lookup error:', creditsError.message, creditsError);
      return new Response(
        JSON.stringify({ error: 'Failed to load credits', detail: creditsError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let credits = creditsRow?.credits ?? 0;
    let resetAt = creditsRow?.reset_at ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // Apply reset before enforcing: if no row or reset_at expired, refresh and use updated balance
    const resetAtDate = new Date(resetAt);
    const now = new Date();
    if (!creditsRow || resetAtDate <= now) {
      const { data: refreshData } = await supabase.rpc('refresh_ai_credits_if_expired', {
        p_user_id: user.id,
        p_tier: tier,
      });
      const refreshResult = refreshData as RefreshCreditsResult | null;
      if (refreshResult?.status === 'ok') {
        credits = refreshResult.credits_remaining;
        resetAt = refreshResult.credits_reset_at;
      }
      // If refresh failed (db_failure), keep credits/resetAt as-is; gate may still block
    }

    // Load latest analysis (one row per user, most recent)
    const { data: latest, error: latestError } = await supabase
      .from('task_analyses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestError) {
      console.error('[analyze-tasks] Latest analysis lookup error:', latestError.message, latestError);
    }

    const newTasksSince = latest ? completedCount - latest.completed_count : Infinity;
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
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          error_type: 'OUT_OF_CREDITS',
          error: 'Out of AI insight credits',
          credits_remaining: 0,
          credits_reset_at: resetAt,
        }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Serve latest analysis if no regen needed
    if (latest && !shouldRegen) {
      return new Response(
        JSON.stringify({
          ...(latest.analysis as object),
          ...creditsPayload(credits, resetAt),
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Richer fetch: project, tags, priority, time
    let richerData;
    try {
      richerData = await fetchRicherTaskData(supabase, user.id);
    } catch (dataErr) {
      console.error('[analyze-tasks] Failed to fetch task data:', dataErr);
      return new Response(
        JSON.stringify({
          error: 'Failed to fetch task data',
          detail: dataErr instanceof Error ? dataErr.message : String(dataErr),
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (richerData.tasks.length === 0) {
      return new Response(JSON.stringify({ error: 'No completed tasks to analyze' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const [activeGoals, recentMilestones] = await Promise.all([
      fetchActiveGoals(supabase, user.id),
      fetchRecentMilestones(supabase, user.id),
    ]);

    const activeGoalsStr =
      activeGoals.length === 0
        ? 'None set'
        : activeGoals
            .map(
              (g) =>
                `${g.type}: ${g.target_value}${g.target_unit ?? ''} (${g.window_days}d window)`
            )
            .join('; ');
    const recentMilestonesStr =
      recentMilestones.length === 0
        ? 'None yet'
        : recentMilestones.map((m) => `${m.milestone_type} on ${m.achieved_at.slice(0, 10)}`).join('; ');

    const outlierSummary =
      richerData.outliers.length === 0
        ? 'None'
        : richerData.outliers
            .map(
              (o) =>
                `"${o.title}" (${o.reason.replace(/_/g, ' ')}, actual ${o.actualMin}min vs ${o.expectedMin}min estimated)`
            )
            .join('; ');

    const promptContext = {
      overall_accuracy: richerData.overallAccuracy,
      clean_task_count: richerData.cleanTasks.length,
      total_task_count: richerData.tasks.length,
      outlier_count: richerData.outliers.length,
      outlier_summary: outlierSummary,
      patterns_json: JSON.stringify(richerData.ratioPatterns, null, 2),
      trend_summary: richerData.trendSummary,
      active_goals: activeGoalsStr,
      recent_milestones: recentMilestonesStr,
      task_data_json: JSON.stringify(richerData.taskDataForPrompt, null, 2),
    };

    const [systemPrompt, userPrompt] = await Promise.all([
      loadSystemPrompt(),
      buildAnalysisPrompt(promptContext),
    ]);

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      console.error('[analyze-tasks] GEMINI_API_KEY not set in Edge Function secrets');
      return new Response(
        JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Gemini API key not configured' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 140000); // 140s — Gemini can be slow; Supabase allows ~150s request idle

    console.log(
      `[analyze-tasks] Generating content with ${MODEL} (${richerData.tasks.length} tasks, tier=${tier})...`
    );
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: userPrompt,
      config: {
        abortSignal: controller.signal,
        systemInstruction: systemPrompt,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            insights: {
              type: Type.ARRAY,
              maxItems: 4,
              items: { type: Type.STRING },
            },
            recommendations: {
              type: Type.ARRAY,
              maxItems: 1,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });

    clearTimeout(timeout);

    const text = response.text;
    if (!text) {
      console.error('[analyze-tasks] Gemini returned no text:', { model: MODEL });
      return new Response(
        JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Empty response from Gemini' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let analysis: Record<string, unknown>;
    try {
      analysis = JSON.parse(text) as Record<string, unknown>;
    } catch (parseError) {
      const salvaged = salvageTruncatedJson(text);
      if (salvaged) {
        analysis = salvaged;
        console.warn('[analyze-tasks] Recovered from truncated JSON');
      } else {
        console.error(
          '[analyze-tasks] Failed to parse Gemini response:',
          { textLength: text.length, parseError: parseError instanceof Error ? parseError.message : String(parseError) }
        );
        return new Response(
          JSON.stringify({
            error_type: 'SERVICE_UNAVAILABLE',
            error: 'Invalid JSON from Gemini',
            detail: parseError instanceof Error ? parseError.message : String(parseError),
          }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Compute checkpoints and milestones (runs after analysis to avoid blocking response)
    let goalsSnapshot: unknown[] = [];
    let milestonesHit: string[] = [];
    if (activeGoals.length > 0) {
      try {
        const result = await computeAndSaveCheckpoints(supabase, user.id, activeGoals);
        goalsSnapshot = result.goalsSnapshot;
        milestonesHit = result.milestonesHit;
      } catch (goalsErr) {
        console.warn('[analyze-tasks] Checkpoint computation failed:', goalsErr);
      }
    }

    // Atomically: decrement credit + insert analysis in one transaction
    const { data: rpcData, error: rpcError } = await supabase.rpc('consume_ai_credit_and_save', {
      p_user_id: user.id,
      p_tier: tier,
      p_completed_count: completedCount,
      p_analysis: analysis,
      p_goals_snapshot: goalsSnapshot.length > 0 ? goalsSnapshot : null,
      p_milestones_hit: milestonesHit.length > 0 ? milestonesHit : null,
    });

    const rpcResult = rpcData as ConsumeCreditsResult | null;
    const rpcStatus = rpcResult?.status;

    // Persistence failure: RPC client error or non-success status — do NOT return new analysis
    if (rpcError || rpcStatus !== 'ok') {
      if (rpcError) {
        console.error('[analyze-tasks] RPC error:', rpcError.message, rpcError);
      }
      if (rpcStatus && rpcStatus !== 'insufficient_credits') {
        console.error('[analyze-tasks] RPC persistence failure:', rpcStatus, rpcResult);
      }

      if (rpcStatus === 'insufficient_credits') {
        // Concurrent request used the last credit while Gemini was running
        console.warn('[analyze-tasks] Credit race: out of credits after Gemini completed');
        const raceResetAt = rpcResult && 'credits_reset_at' in rpcResult ? rpcResult.credits_reset_at : resetAt;
        if (latest) {
          return new Response(
            JSON.stringify({ ...(latest.analysis as object), ...creditsPayload(0, raceResetAt) }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            error_type: 'OUT_OF_CREDITS',
            error: 'Out of AI insight credits',
            credits_remaining: 0,
            credits_reset_at: raceResetAt,
          }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // db_failure or rpcError: return prior analysis if available, else 5xx
      if (latest) {
        return new Response(
          JSON.stringify({ ...(latest.analysis as object), ...creditsPayload(credits, resetAt) }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          error_type: 'SERVICE_UNAVAILABLE',
          error: 'Failed to save AI analysis',
          detail: rpcError?.message ?? (rpcResult && 'message' in rpcResult ? rpcResult.message : rpcStatus),
          rpc_status: rpcStatus ?? 'unknown',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Success: analysis persisted, credit deducted (rpcResult is 'ok' variant here)
    const newCredits =
      rpcResult && 'credits_remaining' in rpcResult && typeof rpcResult.credits_remaining === 'number'
        ? rpcResult.credits_remaining
        : Math.max(0, credits - 1);
    const newResetAt =
      rpcResult && 'credits_reset_at' in rpcResult ? rpcResult.credits_reset_at : resetAt;

    return new Response(
      JSON.stringify({ ...analysis, ...creditsPayload(newCredits, newResetAt) }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    const errStack = error instanceof Error ? error.stack : undefined;
    console.error('[analyze-tasks] Uncaught error:', errMsg, errStack ?? error);

    if (error?.name === 'AbortError') {
      return new Response(
        JSON.stringify({ error_type: 'TIMEOUT', error: 'Gemini request timed out' }),
        { status: 504, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const errorType = classifyGeminiError(error);
    return new Response(
      JSON.stringify({ error_type: errorType, error: 'Internal server error', detail: errMsg }),
      {
        status: errorType === 'RATE_LIMITED' ? 429 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
