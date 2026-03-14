import { useState, useCallback } from 'react';
import {
  suggestTask,
  type SuggestTaskResponse,
  type MinimalSupabaseClient,
} from '@shared/services/llm/service';

export interface UseSuggestTaskReturn {
  suggest: (title: string) => Promise<void>;
  isLoading: boolean;
  isRateLimited: boolean;
}

export function useSuggestTask(
  supabase: MinimalSupabaseClient,
  onSuggestion: (s: SuggestTaskResponse) => void,
): UseSuggestTaskReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const suggest = useCallback(
    async (title: string) => {
      setIsLoading(true);
      setIsRateLimited(false);
      try {
        const result = await suggestTask(supabase, title);
        if (result.isRateLimited) {
          setIsRateLimited(true);
        } else if (result.data) {
          onSuggestion(result.data);
        }
      } catch {
        // silent — no suggestion available
      } finally {
        setIsLoading(false);
      }
    },
    [supabase, onSuggestion],
  );

  return { suggest, isLoading, isRateLimited };
}
