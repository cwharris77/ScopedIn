/**
 * Edge function auth helpers.
 *
 * supabase-js sends `Authorization: Bearer <SUPABASE_ANON_KEY>` when there is no user session
 * (see SupabaseClient._getAccessToken). Passing that value to auth.getUser() throws
 * AuthSessionMissingError — we detect and return 401 instead.
 */

/** Extract JWT from Authorization header (case-insensitive Bearer). */
export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const m = authHeader.match(/^Bearer\s+(\S+)/i);
  return m?.[1] ?? null;
}

/** True if the bearer value is the anon key (not a user access token). */
export function isAnonKeyToken(token: string, anonKey: string): boolean {
  return token === anonKey;
}

/** True if the user signed in anonymously (no email, temporary account). */
export function isAnonymousUser(user: { is_anonymous?: boolean }): boolean {
  return user.is_anonymous === true;
}
