import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const redirectPath = searchParams.get('redirect');
  const redirectUrl = redirectPath?.startsWith('/')
    ? `${origin}${redirectPath}`
    : origin;

  const redirectTo = NextResponse.redirect(redirectUrl);

  if (code) {
    const cookieStore = await cookies();

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            // Write cookies onto the redirect response so they survive the redirect
            cookiesToSet.forEach(({ name, value, options }) =>
              redirectTo.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const loginUrl = new URL('/login', origin);
      loginUrl.searchParams.set('error', 'auth_callback_failed');
      if (redirectPath) loginUrl.searchParams.set('redirect', redirectPath);
      return NextResponse.redirect(loginUrl.toString());
    }
  }

  return redirectTo;
}
