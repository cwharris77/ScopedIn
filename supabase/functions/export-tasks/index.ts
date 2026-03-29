// supabase/functions/export-tasks/index.ts

import { createClient } from 'npm:@supabase/supabase-js@2';
import { extractBearerToken, isAnonKeyToken, isAnonymousUser } from '../_shared/auth.ts';
import { getCorsHeaders } from '../_shared/cors.ts';

/** Mirror of shared/utils/tierGating.ts — Deno cannot import from npm workspace. */
const MAX_EXPORT_DAYS: Record<string, number> = {
  free: 30,
  pro: Infinity,
};

function getMaxExportDays(tier: string): number {
  return MAX_EXPORT_DAYS[tier] ?? MAX_EXPORT_DAYS.free;
}

const PAGE_SIZE = 1000;

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const token = extractBearerToken(req.headers.get('Authorization'));
    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (isAnonKeyToken(token, anonKey)) {
      return new Response(JSON.stringify({ error: 'Sign in required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (isAnonymousUser(user)) {
      return new Response(JSON.stringify({ error: 'Sign in required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Server-side tier lookup — source of truth for enforcement.
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('tier')
      .eq('id', user.id)
      .single();

    const maxExportDays = getMaxExportDays(profile?.tier ?? 'free');

    // Parse request body.
    const body: { startDate?: string; endDate?: string } = await req.json();
    const requestedStart = body.startDate ?? '';
    const requestedEnd = body.endDate ?? new Date().toISOString().slice(0, 10);

    // Clamp startDate server-side — client values cannot be trusted.
    let startDate = requestedStart;
    if (maxExportDays !== Infinity) {
      const minDate = new Date(Date.now() - maxExportDays * 24 * 60 * 60 * 1000);
      const minDateStr = minDate.toISOString().slice(0, 10);
      if (!startDate || startDate < minDateStr) {
        startDate = minDateStr;
      }
    }

    // Paginated query — same logic as shared/utils/fetchTasksForExport.ts.
    const all: unknown[] = [];
    let offset = 0;

    while (true) {
      const { data, error: queryError } = await supabase
        .from('tasks')
        .select('*, projects(name), task_tags(tags(name))')
        .eq('user_id', user.id)
        .gte('created_at', startDate)
        .lte('created_at', requestedEnd + 'T23:59:59.999Z')
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (queryError) {
        return new Response(JSON.stringify({ error: queryError.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (!data?.length) break;

      const enriched = data.map((raw: Record<string, unknown>) => {
        const { projects, task_tags, project_id: _pid, ...rest } = raw as {
          projects: { name: string } | null;
          task_tags: { tags: { name: string } | null }[];
          project_id: unknown;
          [key: string]: unknown;
        };
        return {
          ...rest,
          project: (projects as { name: string } | null)?.name ?? null,
          tags: ((task_tags as { tags: { name: string } | null }[]) ?? [])
            .map((tt) => tt.tags?.name)
            .filter((n): n is string => typeof n === 'string'),
        };
      });

      all.push(...enriched);
      if (data.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }

    return new Response(JSON.stringify({ tasks: all }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[export-tasks] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
