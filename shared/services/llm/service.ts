import { formatLocalCalendarYyyyMmDd } from '@shared/utils/time';

export interface AIAnalysis {
  summary: string;
  insights: string[];
  recommendations: string[];
  /** False when there isn't enough clean task data for pattern detection (< 5 clean tasks). */
  has_patterns?: boolean;
  /** ISO timestamp — when the next manual regen is allowed (populated by the server). */
  regen_available_at?: string;
}

export type AIAnalysisErrorCode =
  | 'SERVICE_UNAVAILABLE'
  | 'UNKNOWN';

/** User-facing messages for each error code. Update here to change copy across all clients. */
export const AI_ANALYSIS_ERROR_MESSAGES: Record<AIAnalysisErrorCode, string> = {
  SERVICE_UNAVAILABLE: 'Insights service is unavailable — try again later.',
  UNKNOWN: 'Failed to generate insights.',
};

export interface AIAnalysisResult {
  data: AIAnalysis | null;
  errorCode: AIAnalysisErrorCode | null;
  /** Raw error message from the edge function body, for logging. */
  errorDetail?: string;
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

/** Normalizes analysis so missing has_patterns is treated as false. */
function normalizeAnalysis(data: AIAnalysis): AIAnalysis {
  return {
    summary: data.summary,
    insights: Array.isArray(data.insights) ? data.insights : [],
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
    has_patterns: typeof data.has_patterns === 'boolean' ? data.has_patterns : false,
    ...(data.regen_available_at !== undefined ? { regen_available_at: data.regen_available_at } : {}),
  };
}

/**
 * Calls the analyze-tasks Supabase Edge Function.
 * Includes a client-side timeout to prevent hanging.
 * @param forceRegen - If true, forces a new analysis even when cache is fresh (subject to 1h cooldown)
 */
export const analyzeTaskPerformance = async (
  supabase: MinimalSupabaseClient,
  timeoutMs: number = 60000,
  forceRegen: boolean = false
): Promise<AIAnalysisResult> => {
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
      let errorDetail: string | undefined;
      try {
        // FunctionsHttpError exposes context: Response — parse the body for error_type and detail
        if (typeof error?.context?.json === 'function') {
          const body = await error.context.json();
          if (typeof body?.error_type === 'string' && body.error_type in AI_ANALYSIS_ERROR_MESSAGES) {
            errorCode = body.error_type as AIAnalysisErrorCode;
          }
          errorDetail = body?.detail ?? body?.error ?? error.message;
        }
      } catch {
        errorDetail = error.message;
      }
      return { data: null, errorCode, errorDetail };
    }

    return { data: normalizeAnalysis(data as AIAnalysis), errorCode: null };
  } catch (err: any) {
    if (err?.message === 'TIMEOUT') {
      return { data: null, errorCode: 'SERVICE_UNAVAILABLE', errorDetail: 'Request timed out' };
    }
    return { data: null, errorCode: 'UNKNOWN', errorDetail: err?.message };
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
  return normalizeAnalysis({
    summary: a.summary as string,
    insights: Array.isArray(a.insights) ? (a.insights as string[]) : [],
    recommendations: Array.isArray(a.recommendations) ? (a.recommendations as string[]) : [],
    has_patterns: typeof a.has_patterns === 'boolean' ? a.has_patterns : false,
  });
}

/** Response from the suggest-task edge function. */
export interface SuggestTaskResponse {
  estimatedMinutes: number;
  /** Names of existing user tags only — validated by postProcess */
  suggestedTags: string[];
  /** Name of an existing user project, or null */
  suggestedProject: string | null;
  confidence: 'low' | 'medium' | 'high';
}

export interface SuggestTaskResult {
  data: SuggestTaskResponse | null;
  isRateLimited: boolean;
  errorDetail?: string;
}

/** A single task extracted from a document by the extract-tasks edge function. */
export interface ExtractedTask {
  name: string;
  description: string | null;
  priority: 'low' | 'medium' | 'high';
  estimated_minutes: number;
  due_date: string | null; // YYYY-MM-DD or null
}

export interface ExtractTasksResult {
  tasks: ExtractedTask[] | null;
  isUpgradeRequired: boolean;
  errorDetail?: string;
}

/**
 * Calls the extract-tasks edge function (Pro only).
 * Parses raw text and returns a list of actionable task drafts.
 */
export const extractTasks = async (
  supabase: MinimalSupabaseClient,
  text: string,
): Promise<ExtractTasksResult> => {
  const { data, error } = await supabase.functions.invoke('extract-tasks', {
    body: { text, today: formatLocalCalendarYyyyMmDd() },
  });

  if (error) {
    try {
      if (typeof error?.context?.json === 'function') {
        const body = await error.context.json();
        if (body?.error_type === 'UPGRADE_REQUIRED') {
          return { tasks: null, isUpgradeRequired: true };
        }
      }
    } catch {
      // ignore body parse failure
    }
    return { tasks: null, isUpgradeRequired: false, errorDetail: error.message };
  }

  if (!Array.isArray(data?.tasks)) {
    return { tasks: null, isUpgradeRequired: false, errorDetail: 'Unexpected response shape' };
  }

  return { tasks: data.tasks as ExtractedTask[], isUpgradeRequired: false };
};

/**
 * Calls the suggest-task edge function.
 * Returns isRateLimited: true when the user has exceeded their hourly limit.
 */
export const suggestTask = async (
  supabase: MinimalSupabaseClient,
  title: string,
): Promise<SuggestTaskResult> => {
  const { data, error } = await supabase.functions.invoke('suggest-task', {
    body: { title },
  });

  if (error) {
    try {
      if (typeof error?.context?.json === 'function') {
        const body = await error.context.json();
        if (body?.error_type === 'RATE_LIMITED') {
          return { data: null, isRateLimited: true };
        }
      }
    } catch {
      // ignore body parse failure
    }
    return { data: null, isRateLimited: false, errorDetail: error.message };
  }

  if (
    data === null ||
    typeof data !== 'object' ||
    typeof data.estimatedMinutes !== 'number' ||
    !Array.isArray(data.suggestedTags) ||
    !['low', 'medium', 'high'].includes(data.confidence)
  ) {
    return { data: null, isRateLimited: false };
  }

  return { data: data as SuggestTaskResponse, isRateLimited: false };
};
