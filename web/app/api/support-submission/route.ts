import { createClient as createServerClient } from '@/lib/supabase/server';
import type { Database } from '@shared/types';
import { contactSubmissionBodySchema } from '@shared/validation/contactSubmission';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

async function getUserFromRequest(request: Request) {
  const supabase = await createServerClient();
  const {
    data: { user: cookieUser },
  } = await supabase.auth.getUser();
  if (cookieUser) {
    return cookieUser;
  }

  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return null;
  }

  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const {
    data: { user },
    error,
  } = await anonClient.auth.getUser(token);
  if (error || !user) {
    return null;
  }
  return user;
}

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = contactSubmissionBodySchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.flatten().fieldErrors;
    const msg = first.message?.[0] ?? first.email?.[0] ?? first.kind?.[0] ?? 'Invalid request';
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const { kind, message, email: bodyEmail } = parsed.data;

  const user = await getUserFromRequest(request);

  const emailFromSession = user?.email ?? undefined;
  const email = bodyEmail && bodyEmail.length > 0 ? bodyEmail : (emailFromSession ?? null);

  if (!email) {
    return NextResponse.json(
      { error: 'Email is required when you are not signed in.' },
      { status: 400 }
    );
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ error: 'Service not configured' }, { status: 500 });
  }

  const adminClient = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey);

  const { error } = await adminClient.from('contact_submissions').insert({
    kind,
    body: message,
    email,
    user_id: user?.id ?? null,
  } satisfies Database['public']['Tables']['contact_submissions']['Insert']);

  if (error) {
    console.error('contact_submissions insert', error);
    return NextResponse.json(
      { error: 'Could not save your message. Try again later.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
