import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

/**
 * Dedicated callback for password recovery. Exchanges the code and redirects to
 * /auth/set-password so the user can set their new password. The main /auth/callback
 * redirects to / which doesn't reliably trigger the PASSWORD_RECOVERY event when
 * the exchange happens server-side.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const setPasswordUrl = `${origin}/auth/set-password`;
  const redirectTo = NextResponse.redirect(setPasswordUrl);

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
            for (const { name, value, options } of cookiesToSet)
              redirectTo.cookies.set(name, value, options);
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const loginUrl = new URL('/login', origin);
      loginUrl.searchParams.set('error', 'auth_callback_failed');
      return NextResponse.redirect(loginUrl.toString());
    }
  } else {
    return NextResponse.redirect(new URL('/login', origin).toString());
  }

  return redirectTo;
}
