// tests/unit/web/hooks/useWebPaywall.test.ts

import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useWebPaywall } from '@/app/(app)/upgrade/hooks/useWebPaywall';

// --- Mocks ---

vi.mock('next/navigation', () => ({
  useSearchParams: vi.fn(() => ({ get: (k: string) => (k === 'success' ? null : null) })),
}));

const mockSession = { user: { id: 'user-123' } };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({ session: mockSession })),
}));

const mockProfile = {
  tier: 'free' as const,
  profile: { subscription_expires_at: null, subscription_provider: null },
  loading: false,
};
vi.mock('@shared/hooks/useProfile', () => ({
  useProfile: vi.fn(() => mockProfile),
}));

vi.mock('@shared/utils/tierGating', () => ({
  isLifetime: vi.fn(() => false),
}));

const mockOfferings = {
  current: {
    availablePackages: [
      { identifier: 'annual_pro', webBillingProduct: { currentPrice: { formattedPrice: '$39.99' } } },
      { identifier: 'monthly_pro', webBillingProduct: { currentPrice: { formattedPrice: '$4.99' } } },
    ],
  },
};

const mockRcInstance = {
  getOfferings: vi.fn().mockResolvedValue(mockOfferings),
  purchase: vi.fn().mockResolvedValue({}),
};

vi.mock('@/lib/revenuecat', () => ({
  configureRevenueCatWeb: vi.fn(() => mockRcInstance),
  getWebCustomerInfo: vi.fn().mockResolvedValue(null),
}));

vi.mock('@shared/hooks/useMountEffect', () => ({
  useMountEffect: vi.fn((fn: () => void) => fn()),
}));

// --- Tests ---

describe('useWebPaywall', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // Restore implementations cleared by clearAllMocks
    const { useMountEffect } = await import('@shared/hooks/useMountEffect');
    vi.mocked(useMountEffect).mockImplementation((fn: () => void) => fn());
    const { useSearchParams } = await import('next/navigation');
    vi.mocked(useSearchParams).mockReturnValue({
      get: (k: string) => (k === 'success' ? null : null),
    } as ReturnType<typeof useSearchParams>);
    const { configureRevenueCatWeb } = await import('@/lib/revenuecat');
    vi.mocked(configureRevenueCatWeb).mockReturnValue(mockRcInstance as never);
    mockRcInstance.getOfferings.mockResolvedValue(mockOfferings);
    mockRcInstance.purchase.mockResolvedValue({});
  });

  it('initializes with loading state', () => {
    mockRcInstance.getOfferings.mockReturnValue(new Promise(() => {})); // never resolves
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    expect(result.current.loading).toBe(true);
  });

  it('loads offerings and auto-selects annual package', async () => {
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.packages).toHaveLength(2);
    expect(result.current.selectedPkg?.identifier).toBe('annual_pro');
  });

  it('falls back to first package when no annual package exists', async () => {
    mockRcInstance.getOfferings.mockResolvedValue({
      current: {
        availablePackages: [
          { identifier: 'monthly_pro', webBillingProduct: { currentPrice: { formattedPrice: '$4.99' } } },
        ],
      },
    });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.selectedPkg?.identifier).toBe('monthly_pro');
  });

  it('sets error when offerings fetch fails', async () => {
    mockRcInstance.getOfferings.mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Network error');
  });

  it('sets error when no packages are available', async () => {
    mockRcInstance.getOfferings.mockResolvedValue({ current: { availablePackages: [] } });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
  });

  it('sets success=true when ?success=true is in URL', async () => {
    const { useSearchParams } = await import('next/navigation');
    vi.mocked(useSearchParams).mockReturnValue({ get: (k: string) => (k === 'success' ? 'true' : null) } as ReturnType<typeof useSearchParams>);
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    expect(result.current.success).toBe(true);
  });

  it('handlePurchase sets success on completion', async () => {
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.handlePurchase();
    });
    expect(result.current.success).toBe(true);
  });

  it('handlePurchase sets error on non-cancel failure', async () => {
    mockRcInstance.purchase.mockRejectedValue({ errorCode: 99, message: 'Card declined' });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.handlePurchase();
    });
    expect(result.current.error).toBe('Card declined');
    expect(result.current.success).toBe(false);
  });

  it('handlePurchase does not set error when user cancels (errorCode 1)', async () => {
    mockRcInstance.purchase.mockRejectedValue({ errorCode: 1, message: 'User cancelled' });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.handlePurchase();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.success).toBe(false);
  });

  it('returns userIsLifetime=false and userIsRecurringPro=false for free users', async () => {
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.userIsLifetime).toBe(false);
    expect(result.current.userIsRecurringPro).toBe(false);
  });
});
