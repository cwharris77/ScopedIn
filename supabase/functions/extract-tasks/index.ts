// supabase/functions/extract-tasks/index.ts

import { createClient } from 'npm:@supabase/supabase-js@2';
import { extractBearerToken, isAnonKeyToken, isAnonymousUser } from '../_shared/auth.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { runRecipe } from '../_shared/llm.ts';
import { extractTasksRecipe, isValidYyyyMmDd } from './recipes.ts';

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  console.log('[extract-tasks] Function invoked');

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
          detail: 'Sign in required.',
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
        JSON.stringify({ error: 'Unauthorized', detail: 'Sign in to use task extraction.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Pro-only feature
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('tier')
      .eq('id', user.id)
      .maybeSingle();
    const tier = profile?.tier ?? 'free';

    if (tier !== 'pro') {
      return new Response(
        JSON.stringify({ error_type: 'UPGRADE_REQUIRED', error: 'Document ingestion is a Pro feature.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Parse request body
    let body: Record<string, unknown> = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      // ignore
    }
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!text || text.length < 10) {
      return new Response(
        JSON.stringify({ error: 'text must be at least 10 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (text.length > 10000) {
      return new Response(
        JSON.stringify({ error: 'text must be 10,000 characters or fewer' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const groqApiKey = Deno.env.get('GROQ_API_KEY') ?? '';
    if (!groqApiKey) {
      console.warn('[extract-tasks] GROQ_API_KEY not set');
      return new Response(
        JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'AI service not configured.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Prefer client-provided calendar date (user's local "today") when valid; otherwise UTC date from the server.
    const todayFromClient =
      typeof body.today === 'string' && isValidYyyyMmDd(body.today) ? body.today : null;
    const today = todayFromClient ?? new Date().toISOString().split('T')[0];

    let result;
    try {
      result = await runRecipe(extractTasksRecipe, { text, today }, groqApiKey);
    } catch (err) {
      console.warn('[extract-tasks] Groq call failed:', err);
      return new Response(
        JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Extraction failed. Try again.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('[extract-tasks] Uncaught error:', errMsg);
    return new Response(
      JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
