export interface AIAnalysis {
  summary: string;
  insights: string[];
  recommendations: string[];
  /** Credits remaining for AI insights (credit-based tier) */
  credits_remaining?: number;
  /** ISO timestamp when credits reset */
  credits_reset_at?: string;
}

export type AIAnalysisErrorCode =
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'OUT_OF_CREDITS'
  | 'UNKNOWN';

/** User-facing messages for each error code. Update here to change copy across all clients. */
export const AI_ANALYSIS_ERROR_MESSAGES: Record<AIAnalysisErrorCode, string> = {
  RATE_LIMITED: 'Too many requests — try again in a few minutes.',
  SERVICE_UNAVAILABLE: 'AI service is unavailable — try again later.',
  TIMEOUT: 'Analysis is taking too long — try again.',
  OUT_OF_CREDITS: 'Out of AI credits this week.',
  UNKNOWN: 'Failed to generate insights.',
};

export interface AIAnalysisResult {
  data: AIAnalysis | null;
  errorCode: AIAnalysisErrorCode | null;
}

/**
 * Minimal interface for Supabase client to avoid version compatibility issues
 * between different projects (Expo vs Web).
 */
export interface MinimalSupabaseClient {
  functions: {
    invoke: (functionName: string, options?: any) => Promise<{ data: any; error: any }>;
  };
}

/**
 * Gemini AI service for task performance analysis
 * Calls the analyze-tasks Supabase Edge Function
 * Includes a timeout to prevent hanging.
 * @param forceRegen - If true, forces a new analysis even when cache is fresh (uses 1 credit)
 */
export const analyzeTaskPerformance = async (
  supabase: MinimalSupabaseClient,
  timeoutMs: number = 60000,
  forceRegen: boolean = false
): Promise<AIAnalysisResult> => {
  console.log('[geminiService] Starting task performance analysis...');

  let timeoutId: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
  });

  try {
    const invokePromise = forceRegen
      ? supabase.functions.invoke('analyze-tasks', { body: { force_regen: true } })
      : supabase.functions.invoke('analyze-tasks');

    const response = await Promise.race([invokePromise, timeoutPromise]);

    const { data, error } = response as { data: any; error: any };

    if (error) {
      let errorCode: AIAnalysisErrorCode = 'UNKNOWN';
      try {
        // FunctionsHttpError exposes context: Response — parse the body for error_type
        if (typeof error?.context?.json === 'function') {
          const body = await error.context.json();
          if (typeof body?.error_type === 'string' && body.error_type in AI_ANALYSIS_ERROR_MESSAGES) {
            errorCode = body.error_type as AIAnalysisErrorCode;
          }
        }
      } catch {
        // ignore parse failure
      }
      console.error('[geminiService] Edge function returned error:', error.message ?? error);
      return { data: null, errorCode };
    }

    console.log('[geminiService] Analysis completed successfully');
    return { data: data as AIAnalysis, errorCode: null };
  } catch (err: any) {
    if (err?.message === 'TIMEOUT') {
      console.error(`[geminiService] Analysis timed out after ${timeoutMs}ms`);
      return { data: null, errorCode: 'TIMEOUT' };
    }
    console.error('[geminiService] Gemini Analysis Error:', err);
    return { data: null, errorCode: 'UNKNOWN' };
  } finally {
    clearTimeout(timeoutId!);
  }
};

/**
 * Fetches the latest saved task analysis from the database.
 * Use as a fallback when analyzeTaskPerformance fails (timeout, error).
 * Requires a Supabase client with from/select (createClient()).
 */
export async function fetchLatestTaskAnalysis(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any
): Promise<AIAnalysis | null> {
  const { data, error } = await supabase
    .from('task_analyses')
    .select('analysis')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data?.analysis) return null;
  const a = data.analysis as Record<string, unknown>;
  if (!a || typeof a.summary !== 'string') return null;
  return {
    summary: a.summary,
    insights: Array.isArray(a.insights) ? (a.insights as string[]) : [],
    recommendations: Array.isArray(a.recommendations) ? (a.recommendations as string[]) : [],
  };
}
