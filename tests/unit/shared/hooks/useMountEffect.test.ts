/**
 * useMountEffect hook unit tests.
 * Verifies effect runs on mount and cleanup runs on unmount.
 */

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useMountEffect } from '@shared/hooks/useMountEffect';

describe('useMountEffect', () => {
  it('runs effect on mount', () => {
    const effect = vi.fn();
    renderHook(() => useMountEffect(effect));
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it('runs cleanup on unmount when effect returns one', () => {
    const cleanup = vi.fn();
    const effect = vi.fn(() => cleanup);
    const { unmount } = renderHook(() => useMountEffect(effect));
    expect(effect).toHaveBeenCalledTimes(1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('does not run cleanup when effect returns void', () => {
    const effect = vi.fn(() => {});
    const { unmount } = renderHook(() => useMountEffect(effect));
    unmount();
    expect(effect).toHaveBeenCalledTimes(1);
  });
});
