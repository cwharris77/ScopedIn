import { describe, it, expect } from 'vitest';
import { isPro, isLifetime, getTierLimits } from '@shared/utils/tierGating';

describe('isPro', () => {
  it('returns true for pro tier', () => {
    expect(isPro('pro')).toBe(true);
  });
  it('returns false for free tier', () => {
    expect(isPro('free')).toBe(false);
  });
  it('returns false for unknown tier', () => {
    expect(isPro('enterprise')).toBe(false);
  });
});

describe('isLifetime', () => {
  it('returns true when pro with null expires_at', () => {
    expect(isLifetime('pro', null)).toBe(true);
  });
  it('returns true when pro with undefined expires_at', () => {
    expect(isLifetime('pro', undefined)).toBe(true);
  });
  it('returns false when pro with a future expires_at (recurring)', () => {
    expect(isLifetime('pro', '2027-01-01T00:00:00Z')).toBe(false);
  });
  it('returns false when pro with a past expires_at (lapsed)', () => {
    expect(isLifetime('pro', '2020-01-01T00:00:00Z')).toBe(false);
  });
  it('returns false when free with null expires_at', () => {
    expect(isLifetime('free', null)).toBe(false);
  });
  it('returns false when free with undefined expires_at', () => {
    expect(isLifetime('free', undefined)).toBe(false);
  });
});

describe('getTierLimits', () => {
  it('returns pro limits for pro tier', () => {
    expect(getTierLimits('pro').canExport).toBe(true);
    expect(getTierLimits('pro').canFocusMode).toBe(true);
  });
  it('falls back to free limits for unknown tier', () => {
    expect(getTierLimits('unknown').canExport).toBe(false);
    expect(getTierLimits('unknown').canFocusMode).toBe(false);
  });
  it('disables focus mode for free tier', () => {
    expect(getTierLimits('free').canFocusMode).toBe(false);
  });
});
