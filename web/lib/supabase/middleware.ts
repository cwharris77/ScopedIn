import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    // Env vars not configured — let the request through without auth checks
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        supabaseResponse = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet)
          supabaseResponse.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Admin routes: require user to be in ADMIN_EMAILS (server-side, no hydration flash)
  if (request.nextUrl.pathname.startsWith('/admin')) {
    const adminEmails = getAdminEmails();
    if (!user?.email || !adminEmails.includes(user.email.toLowerCase())) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      url.search = '';
      return NextResponse.redirect(url);
    }
  }

  // On the demo subdomain, unauthenticated visitors are auto-signed in anonymously
  // via /demo-start rather than being sent to the marketing page.
  const host = request.headers.get('host') ?? '';
  const isDemoDomain = host.startsWith('demo.');

  const publicPaths = [
    '/login',
    '/signup',
    '/forgot-password',
    '/auth/callback',
    '/auth/recovery/callback',
    '/auth/set-password',
    '/about',
    '/mobile',
    '/privacy',
    '/terms',
    '/delete-account',
    '/demo-start',
    /** Mobile app POSTs here with Bearer token (no web cookies). Route validates JWT. */
    '/api/support-submission',
    '/.well-known', // assetlinks.json, apple-app-site-association (required for app link verification)
    '/robots.txt',
  ];
  const isPublic = publicPaths.some((p) => request.nextUrl.pathname.startsWith(p));

  // On the demo domain, all unauthenticated requests go to /demo-start
  // (except the paths needed to complete the sign-in flow itself, and robots.txt so
  // crawlers can read the demo host's disallow-all instead of starting demo sessions).
  const demoDomainPassthrough = ['/demo-start', '/auth/', '/robots.txt'];
  const isDemoDomainPassthrough = demoDomainPassthrough.some((p) =>
    request.nextUrl.pathname.startsWith(p)
  );

  if (!user && isDemoDomain && !isDemoDomainPassthrough) {
    const url = request.nextUrl.clone();
    url.pathname = '/demo-start';
    return NextResponse.redirect(url);
  }

  if (!user && !isDemoDomain && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/about';
    return NextResponse.redirect(url);
  }

  if (user && request.nextUrl.pathname.startsWith('/login')) {
    const redirectTo = request.nextUrl.searchParams.get('redirect');
    const url = request.nextUrl.clone();
    url.pathname = redirectTo?.startsWith('/') ? redirectTo : '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
