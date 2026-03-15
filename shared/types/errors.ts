/**
 * Minimal error interface to avoid direct dependency on @supabase/supabase-js
 * which causes build issues in some environments.
 */
export interface MinimalPostgrestError {
  message: string;
  details: string;
  hint: string;
  code: string;
}

/**
 * Normalize an unknown query error into MinimalPostgrestError shape.
 */
export function normalizePostgrestError(err: unknown): MinimalPostgrestError {
  const cast = err as MinimalPostgrestError | undefined;
  return {
    message: cast?.message ?? String(err),
    details: cast?.details ?? '',
    hint: cast?.hint ?? '',
    code: cast?.code ?? '',
  };
}
