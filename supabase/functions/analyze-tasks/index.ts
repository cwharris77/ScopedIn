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

const TIER_LIMITS: Record<string, { cacheTtlMs: number; taskThreshold: number }> = {
  free: { cacheTtlMs: 7 * 24 * 60 * 60 * 1000, taskThreshold: 5 },
  pro: { cacheTtlMs: 3 * 24 * 60 * 60 * 1000, taskThreshold: 2 },
};
const MODEL = 'gemini-2.5-flash-lite';

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  console.log('[analyze-tasks] Function invoked');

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
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('tier')
      .eq('id', user.id)
      .maybeSingle();

    const tier = profile?.tier ?? 'free';
    const limits = TIER_LIMITS[tier] ?? TIER_LIMITS.free;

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

    // Check for cached analysis
    const { data: cached, error: cacheError } = await supabase
      .from('task_analyses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (cacheError) {
      console.error('[analyze-tasks] Cache lookup error:', cacheError.message, cacheError);
    }

    if (cached) {
      const ageMs = Date.now() - new Date(cached.created_at).getTime();
      const newTasksSince = completedCount - cached.completed_count;

      if (ageMs < limits.cacheTtlMs && newTasksSince < limits.taskThreshold) {
        return new Response(JSON.stringify(cached.analysis), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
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

    const promptContext = {
      overall_accuracy: richerData.overallAccuracy,
      accuracy_by_project: JSON.stringify(richerData.accuracyByProject),
      accuracy_by_tag: JSON.stringify(richerData.accuracyByTag),
      trend_summary: richerData.trendSummary,
      active_goals: activeGoalsStr,
      recent_milestones: recentMilestonesStr,
      task_data_json: JSON.stringify(richerData.taskDataForPrompt, null, 2),
    };

    const [systemPrompt, userPrompt] = await Promise.all([
      loadSystemPrompt(),
      buildAnalysisPrompt(promptContext),
    ]);

    const fullPrompt = `${systemPrompt}\n\n---\n\n${userPrompt}`;

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      console.error('[analyze-tasks] GEMINI_API_KEY not set in Edge Function secrets');
      return new Response(JSON.stringify({ error: 'Gemini API key not configured' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50000);

    console.log(
      `[analyze-tasks] Generating content with ${MODEL} (${richerData.tasks.length} tasks, tier=${tier})...`
    );
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: fullPrompt,
      config: {
        abortSignal: controller.signal,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            insights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });

    clearTimeout(timeout);

    const text = response.text;
    if (!text) {
      console.error('[analyze-tasks] Gemini returned no text:', JSON.stringify(response));
      return new Response(JSON.stringify({ error: 'Empty response from Gemini' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let analysis: Record<string, unknown>;
    try {
      analysis = JSON.parse(text) as Record<string, unknown>;
    } catch (parseError) {
      console.error('[analyze-tasks] Failed to parse Gemini response:', text, parseError);
      return new Response(
        JSON.stringify({
          error: 'Invalid JSON from Gemini',
          detail: parseError instanceof Error ? parseError.message : String(parseError),
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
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

    const insertPayload: Record<string, unknown> = {
      user_id: user.id,
      analysis,
      completed_count: completedCount,
    };
    if (goalsSnapshot.length > 0) {
      insertPayload.goals_snapshot = goalsSnapshot;
    }
    if (milestonesHit.length > 0) {
      insertPayload.milestones_hit = milestonesHit;
    }

    const { error: insertError } = await supabase
      .from('task_analyses')
      .insert(insertPayload);

    if (insertError) {
      console.error('[analyze-tasks] Failed to cache analysis:', insertError.message, insertError);
    }

    return new Response(JSON.stringify(analysis), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    const errStack = error instanceof Error ? error.stack : undefined;
    console.error('[analyze-tasks] Uncaught error:', errMsg, errStack ?? error);

    if (error instanceof DOMException && error.name === 'AbortError') {
      return new Response(JSON.stringify({ error: 'Gemini request timed out' }), {
        status: 504,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        detail: errMsg,
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
