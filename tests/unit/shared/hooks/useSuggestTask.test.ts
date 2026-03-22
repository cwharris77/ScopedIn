import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import { mockSupabaseClient } from '../../../helpers/mocks';
import type { SuggestTaskResponse } from '@shared/services/llm/service';

const mockSuggestion: SuggestTaskResponse = {
  estimatedMinutes: 30,
  suggestedTags: ['backend'],
  suggestedProject: 'ScopedIn',
  confidence: 'high',
};

describe('useSuggestTask', () => {
  it('starts with false loading and rate-limit state', () => {
    const client = mockSupabaseClient();
    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRateLimited).toBe(false);
  });

  it('sets isLoading true while request is in flight', async () => {
    const client = mockSupabaseClient();
    let resolve!: (v: { data: SuggestTaskResponse; error: null }) => void;
    client.functions.invoke.mockReturnValue(new Promise((r) => { resolve = r; }));

    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    // Start suggest without awaiting — keep it in flight
    const suggestPromise = result.current.suggest('Fix bug');

    // Flush the synchronous setState calls from the start of suggest
    await act(async () => {});

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolve({ data: mockSuggestion, error: null });
      await suggestPromise;
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('calls onSuggestion with result on success', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: mockSuggestion, error: null });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(onSuggestion).toHaveBeenCalledWith(mockSuggestion);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRateLimited).toBe(false);
  });

  it('does not call onSuggestion on null response', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: null, error: null });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(onSuggestion).not.toHaveBeenCalled();
  });

  it('sets isRateLimited true on RATE_LIMITED error', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Too many requests',
        context: { json: async () => ({ error_type: 'RATE_LIMITED' }) },
      },
    });

    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(result.current.isRateLimited).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it('does not call onSuggestion on generic error', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: 'Server error' },
    });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(onSuggestion).not.toHaveBeenCalled();
    expect(result.current.isRateLimited).toBe(false);
  });

  it('clears isRateLimited on next suggest call', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: 'Too many requests',
          context: { json: async () => ({ error_type: 'RATE_LIMITED' }) },
        },
      })
      .mockResolvedValueOnce({ data: mockSuggestion, error: null });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => { await result.current.suggest('Fix bug'); });
    expect(result.current.isRateLimited).toBe(true);

    await act(async () => { await result.current.suggest('Fix bug'); });
    expect(result.current.isRateLimited).toBe(false);
    expect(onSuggestion).toHaveBeenCalledWith(mockSuggestion);
  });

  it('exposes lastConfidence after successful suggestion', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: mockSuggestion, error: null });

    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));
    expect(result.current.lastConfidence).toBeNull();

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(result.current.lastConfidence).toBe('high');
  });
});

describe('useSuggestTask debounce (suggestOnTitle)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not call suggest immediately on title change', () => {
    const client = mockSupabaseClient();
    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    act(() => {
      result.current.suggestOnTitle('Design sync meeting');
    });

    expect(client.functions.invoke).not.toHaveBeenCalled();
  });

  it('calls suggest after 1.5s of no changes', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: mockSuggestion, error: null });
    const onSuggestion = vi.fn();
    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    act(() => {
      result.current.suggestOnTitle('Design sync');
    });

    await act(async () => {
      vi.advanceTimersByTime(1500);
    });

    expect(client.functions.invoke).toHaveBeenCalledWith('suggest-task', {
      body: { title: 'Design sync' },
    });
  });

  it('resets debounce timer on each title change', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: mockSuggestion, error: null });
    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    act(() => {
      result.current.suggestOnTitle('Des');
    });

    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    act(() => {
      result.current.suggestOnTitle('Design sync');
    });

    // 1s after second call — should NOT have fired yet
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(client.functions.invoke).not.toHaveBeenCalled();

    // 1.5s after second call — should fire
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(client.functions.invoke).toHaveBeenCalledOnce();
  });

  it('does not trigger for titles shorter than 3 chars', async () => {
    const client = mockSupabaseClient();
    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    act(() => {
      result.current.suggestOnTitle('De');
    });

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(client.functions.invoke).not.toHaveBeenCalled();
  });

  it('clears pending debounce on unmount', async () => {
    const client = mockSupabaseClient();
    const { result, unmount } = renderHook(() => useSuggestTask(client, vi.fn()));

    act(() => {
      result.current.suggestOnTitle('Design sync');
    });

    // Unmount before debounce fires
    unmount();

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    // suggest should never have been called — timer was cleared on unmount
    expect(client.functions.invoke).not.toHaveBeenCalled();
  });

  it('preserves lastConfidence across multiple suggest calls', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke
      .mockResolvedValueOnce({
        data: { ...mockSuggestion, confidence: 'low' },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { ...mockSuggestion, confidence: 'high' },
        error: null,
      });
    const onSuggestion = vi.fn();
    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('First task');
    });
    expect(result.current.lastConfidence).toBe('low');

    await act(async () => {
      await result.current.suggest('Second task');
    });
    expect(result.current.lastConfidence).toBe('high');
  });
});
