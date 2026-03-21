// supabase/functions/suggest-task/index.ts

import { createClient } from 'npm:@supabase/supabase-js@2';
import { extractBearerToken, isAnonKeyToken, isAnonymousUser } from '../_shared/auth.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { runRecipe } from '../_shared/llm.ts';
import { suggestTaskRecipe, type TaskHistoryItem } from './recipes.ts';

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  console.log('[suggest-task] Function invoked');

  try {
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const token = extractBearerToken(req.headers.get('Authorization'));
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    if (isAnonKeyToken(token, anonKey)) {
      return new Response(
        JSON.stringify({
          error: 'Unauthorized',
          detail: 'Sign in required. The app must call this function with a logged-in session.',
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const bearerHeader = `Bearer ${token}`;
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      anonKey,
      { global: { headers: { Authorization: bearerHeader } } },
    );
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (isAnonymousUser(user)) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized', detail: 'Sign in to use task suggestions.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Parse request body
    let title = '';
    try {
      const body = await req.json();
      title = typeof body?.title === 'string' ? body.title.trim() : '';
    } catch {
      // ignore
    }

    if (!title || title.length < 3) {
      return new Response(
        JSON.stringify({ error: 'title must be at least 3 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Check GROQ_API_KEY before consuming rate limit quota
    const groqApiKey = Deno.env.get('GROQ_API_KEY') ?? '';
    if (!groqApiKey) {
      console.warn('[suggest-task] GROQ_API_KEY not set');
      return new Response(
        JSON.stringify(null),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Fetch user tier
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('tier')
      .eq('id', user.id)
      .maybeSingle();
    const tier = profile?.tier ?? 'free';

    // Atomic rate limit check + insert
    const { data: limitData, error: limitError } = await supabase.rpc(
      'check_suggestion_rate_limit',
      { p_tier: tier },
    );

    if (limitError) {
      console.error('[suggest-task] Rate limit RPC error:', limitError.message);
      return new Response(
        JSON.stringify({ error: 'Service unavailable' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (!(limitData as { allowed: boolean })?.allowed) {
      return new Response(
        JSON.stringify({ error_type: 'RATE_LIMITED', error: 'Too many suggestions. Try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Fetch last 30 completed tasks
    const { data: completedTasks } = await supabase
      .from('tasks')
      .select(`
        name,
        estimated_minutes,
        actual_seconds,
        project:projects(name),
        task_tags(tags(name))
      `)
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false })
      .limit(30);

    const taskHistory: TaskHistoryItem[] = (completedTasks ?? []).map((t: any) => ({
      title: t.name,
      project: t.project?.name ?? 'No project',
      tags: (t.task_tags ?? [])
        .map((tt: any) => tt.tags?.name)
        .filter(Boolean),
      estimatedMinutes: t.estimated_minutes ?? 0,
      actualMinutes: t.actual_seconds != null ? Math.round(t.actual_seconds / 60) : null,
    }));

    // Fetch available tags and projects
    const [{ data: allTags }, { data: allProjects }] = await Promise.all([
      supabase.from('tags').select('name').eq('user_id', user.id),
      supabase.from('projects').select('name').eq('user_id', user.id),
    ]);

    const availableTags = (allTags ?? []).map((t: any) => t.name as string);
    const availableProjects = (allProjects ?? []).map((p: any) => p.name as string);

    let suggestion;
    try {
      suggestion = await runRecipe(
        suggestTaskRecipe,
        { title, taskHistory, availableTags, availableProjects },
        groqApiKey,
      );
    } catch (err) {
      console.warn('[suggest-task] Groq call failed, returning null:', err);
      return new Response(
        JSON.stringify(null),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Validate tag/project names against available lists
    suggestion.suggestedTags = suggestion.suggestedTags.filter((t) => availableTags.includes(t));
    if (suggestion.suggestedProject && !availableProjects.includes(suggestion.suggestedProject)) {
      suggestion.suggestedProject = null;
    }

    return new Response(
      JSON.stringify(suggestion),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('[suggest-task] Uncaught error:', errMsg);
    return new Response(
      JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
