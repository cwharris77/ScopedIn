/**
 * Admin CRUD proxy - forwards to Supabase PostgREST with service role.
 * Only admins (ADMIN_EMAILS) can access. Used by shadcn-admin-kit data provider.
 */
import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const dynamic = 'force-dynamic';

async function handler(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const isAdmin = ADMIN_EMAILS.includes(user.email.toLowerCase());
  if (!isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json({ error: 'Service role not configured' }, { status: 500 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const pathname = request.nextUrl.pathname;
  const slug = pathname.replace(/^\/api\/admin\/?/, '').replace(/^\//, '');
  const path = slug ? `/${slug}` : '';
  const search = request.nextUrl.search;
  const target = `${url}/rest/v1${path}${search}`;

  const headers: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': request.headers.get('content-type') ?? 'application/json',
    Accept: request.headers.get('accept') ?? 'application/json',
    Prefer: request.headers.get('prefer') ?? '',
  };
  if (headers.Prefer === '') delete headers.Prefer;

  const init: RequestInit = {
    method: request.method,
    headers,
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const body = await request.text();
    if (body) init.body = body;
  }

  const res = await fetch(target, init);
  const text = await res.text();
  const resHeaders = new Headers();
  const contentRange = res.headers.get('content-range');
  if (contentRange) resHeaders.set('Content-Range', contentRange);

  return new NextResponse(text, {
    status: res.status,
    headers: resHeaders,
  });
}

export async function GET(request: NextRequest) {
  return handler(request);
}
export async function POST(request: NextRequest) {
  return handler(request);
}
export async function PATCH(request: NextRequest) {
  return handler(request);
}
export async function PUT(request: NextRequest) {
  return handler(request);
}
export async function DELETE(request: NextRequest) {
  return handler(request);
}
