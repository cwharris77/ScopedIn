import { useState, useCallback, useRef } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import {
  suggestTask,
  type SuggestTaskResponse,
  type MinimalSupabaseClient,
} from '@shared/services/llm/service';

const SUGGEST_DEBOUNCE_MS = 1500;

export interface UseSuggestTaskReturn {
  suggest: (title: string) => Promise<void>;
  /** Debounced auto-trigger — call on every title keystroke. Fires after 1.5s of inactivity. */
  suggestOnTitle: (title: string) => void;
  isLoading: boolean;
  isRateLimited: boolean;
  /** Confidence from the most recent successful suggestion. */
  lastConfidence: 'low' | 'medium' | 'high' | null;
}

export function useSuggestTask(
  supabase: MinimalSupabaseClient,
  onSuggestion: (s: SuggestTaskResponse) => void,
): UseSuggestTaskReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [lastConfidence, setLastConfidence] = useState<'low' | 'medium' | 'high' | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suggest = useCallback(
    async (title: string) => {
      setIsLoading(true);
      setIsRateLimited(false);
      try {
        const result = await suggestTask(supabase, title);
        if (result.isRateLimited) {
          setIsRateLimited(true);
        } else if (result.data) {
          setLastConfidence(result.data.confidence ?? null);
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

  const suggestOnTitle = useCallback(
    (title: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (title.trim().length < 3) return;
      debounceRef.current = setTimeout(() => {
        suggest(title.trim());
      }, SUGGEST_DEBOUNCE_MS);
    },
    [suggest],
  );

  // Clear pending debounce on unmount to prevent state updates after unmount
  useMountEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  });

  return { suggest, suggestOnTitle, isLoading, isRateLimited, lastConfidence };
}
