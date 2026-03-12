'use client';

import { createClient } from '@/lib/supabase/client';
import {
  analyzeTaskPerformance,
  fetchLatestTaskAnalysis,
} from '@shared/services/llm/service';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

export const AI_INSIGHTS_QUERY_KEY = ['aiInsights'] as const;

interface UseAiInsightsOptions {
  enabled: boolean;
}

export function useAiInsights({ enabled }: UseAiInsightsOptions) {
  const supabase = useMemo(() => createClient(), []);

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

  return { analysis, loading, isError, refetch };
}
