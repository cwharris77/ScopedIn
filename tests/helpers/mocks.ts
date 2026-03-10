import { vi, type Mock } from 'vitest';

/**
 * Creates a mock Supabase client for testing edge function calls.
 */
export function mockSupabaseClient() {
  return {
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: null, error: null }) as Mock,
    },
  };
}

export type QueryResult = { data: unknown; error: unknown };

/**
 * Creates a thenable chain for mocking Supabase PostgREST queries.
 * Use when mocking from().select().eq() etc.
 * The chain is awaitable (for select/update) and has .single() for insert.
 */
export function mockPostgrestChain(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.neq = vi.fn().mockReturnValue(chain);
  chain.in = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.update = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(result);
  (chain as typeof chain & {
    then: (onFulfilled?: (v: QueryResult) => unknown) => Promise<unknown>;
  }).then = (onFulfilled) => Promise.resolve(result).then(onFulfilled);
  return chain;
}
