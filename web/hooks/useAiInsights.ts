'use client';

import { createClient } from '@/lib/supabase/client';
import {
  AI_ANALYSIS_ERROR_MESSAGES,
  AIAnalysis,
  AIAnalysisErrorCode,
  analyzeTaskPerformance,
  fetchLatestTaskAnalysis,
} from '@shared/services/llm/service';
import { logger } from '@shared/utils';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const AI_INSIGHTS_QUERY_KEY = ['aiInsights'] as const;

interface UseAiInsightsOptions {
  enabled: boolean;
}

export function useAiInsights({ enabled }: UseAiInsightsOptions) {
  const supabase = useMemo(() => createClient(), []);
  const queryClient = useQueryClient();

  const {
    data: analysis,
    isPending: loading,
    isError,
    refetch,
  } = useQuery({
    queryKey: AI_INSIGHTS_QUERY_KEY,
    queryFn: async () => {
      const { data, errorCode, errorDetail } = await analyzeTaskPerformance(supabase);
      if (data) return data;
      // Silently fall back to last saved analysis on initial load error
      const fallback = await fetchLatestTaskAnalysis(supabase).catch(() => null);
      if (fallback) return fallback;
      throw Object.assign(new Error(errorDetail ?? `Analysis failed (${errorCode ?? 'UNKNOWN'})`), {
        errorCode: errorCode ?? 'UNKNOWN',
      });
    },
    enabled,
    staleTime: Infinity,
    retry: false,
  });

  const { mutate: regen, isPending: regenLoading } = useMutation({
    mutationFn: async () => {
      const { data, errorCode, errorDetail } = await analyzeTaskPerformance(
        supabase,
        undefined,
        true
      );
      if (!data)
        throw Object.assign(new Error(errorDetail ?? `Regen failed (${errorCode ?? 'UNKNOWN'})`), {
          errorCode: errorCode ?? 'UNKNOWN',
        });
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(AI_INSIGHTS_QUERY_KEY, data);
    },
    onError: async (err: Error & { errorCode?: AIAnalysisErrorCode }) => {
      logger.error(err);
      toast.error(AI_ANALYSIS_ERROR_MESSAGES[err.errorCode ?? 'UNKNOWN']);
      const fallback = await fetchLatestTaskAnalysis(supabase).catch(() => null);
      if (fallback) {
        const current = queryClient.getQueryData<AIAnalysis>(AI_INSIGHTS_QUERY_KEY);
        queryClient.setQueryData(AI_INSIGHTS_QUERY_KEY, {
          ...fallback,
          credits_remaining: current?.credits_remaining,
          credits_reset_at: current?.credits_reset_at,
        });
      }
    },
  });

  return { analysis, loading, isError, regenLoading, regen, refetch };
}
