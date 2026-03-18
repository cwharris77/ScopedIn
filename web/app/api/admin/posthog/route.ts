import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

const EXCLUDED_EMAILS = (process.env.POSTHOG_EXCLUDE_EMAILS ?? process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim())
  .filter((e) => EMAIL_RE.test(e));

const emailExclusionClause =
  EXCLUDED_EMAILS.length > 0
    ? `AND person.properties.$email NOT IN (${EXCLUDED_EMAILS.map((e) => `'${e}'`).join(', ')})`
    : '';

const PH_HOST = process.env.POSTHOG_HOST ?? 'https://us.posthog.com';
const PH_PROJECT = process.env.POSTHOG_PROJECT_ID;
const PH_KEY = process.env.POSTHOG_PERSONAL_API_KEY;

async function runHogQL(query: string) {
  const res = await fetch(`${PH_HOST}/api/projects/${PH_PROJECT}/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PH_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PostHog query failed ${res.status}: ${text}`);
  }
  return res.json();
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!PH_KEY || !PH_PROJECT) {
    return NextResponse.json({ error: 'PostHog not configured' }, { status: 503 });
  }

  const metric = request.nextUrl.searchParams.get('metric');

  try {
    if (metric === 'pageviews') {
      const result = await runHogQL(`
        SELECT toDate(timestamp) AS date, count() AS count
        FROM events
        WHERE event = '$pageview'
          AND timestamp >= now() - INTERVAL 30 DAY
          ${emailExclusionClause}
        GROUP BY date
        ORDER BY date ASC
      `);
      const data = (result.results ?? []).map(([date, count]: unknown[]) => ({
        date: String(date),
        count: Number(count),
      }));
      return NextResponse.json(data);
    }

    if (metric === 'visitors') {
      const result = await runHogQL(`
        SELECT toDate(timestamp) AS date, count(DISTINCT distinct_id) AS count
        FROM events
        WHERE event = '$pageview'
          AND timestamp >= now() - INTERVAL 30 DAY
          ${emailExclusionClause}
        GROUP BY date
        ORDER BY date ASC
      `);
      const data = (result.results ?? []).map(([date, count]: unknown[]) => ({
        date: String(date),
        count: Number(count),
      }));
      return NextResponse.json(data);
    }

    if (metric === 'top-pages') {
      const result = await runHogQL(`
        SELECT properties.$pathname AS path, count() AS views
        FROM events
        WHERE event = '$pageview'
          AND timestamp >= now() - INTERVAL 30 DAY
          AND properties.$pathname IS NOT NULL
          ${emailExclusionClause}
        GROUP BY path
        ORDER BY views DESC
        LIMIT 10
      `);
      const data = (result.results ?? []).map(([path, views]: unknown[]) => ({
        path: String(path),
        views: Number(views),
      }));
      return NextResponse.json(data);
    }

    if (metric === 'funnel') {
      const result = await runHogQL(`
        SELECT
          countIf(event = '$pageview') AS visited,
          countIf(event = '$identify') AS signed_up,
          countIf(event = 'task_completed') AS task_completed
        FROM events
        WHERE timestamp >= now() - INTERVAL 30 DAY
          ${emailExclusionClause}
      `);
      const [row] = (result.results ?? [[0, 0, 0]]) as unknown[][];
      const safeRow = (row as unknown[]) ?? [0, 0, 0];
      return NextResponse.json({
        steps: [
          { label: 'Visited', count: Number(safeRow[0]) },
          { label: 'Logged In', count: Number(safeRow[1]) },
          { label: 'Completed Task', count: Number(safeRow[2]) },
        ],
      });
    }

    return NextResponse.json({ error: 'Unknown metric' }, { status: 400 });
  } catch (err) {
    console.error('PostHog proxy error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
