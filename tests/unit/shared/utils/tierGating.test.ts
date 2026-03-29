import { describe, it, expect } from 'vitest';
import { isPro, isLifetime, getTierLimits, TIER_LIMITS } from '@shared/utils/tierGating';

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
  describe('free tier', () => {
    it('maxActiveGoals is 1', () => {
      expect(getTierLimits('free').maxActiveGoals).toBe(1);
    });
    it('canExport is true', () => {
      expect(getTierLimits('free').canExport).toBe(true);
    });
    it('maxExportDays is 30', () => {
      expect(getTierLimits('free').maxExportDays).toBe(30);
    });
    it('advancedRecurrence is false', () => {
      expect(getTierLimits('free').advancedRecurrence).toBe(false);
    });
    it('canAdvancedAnalytics is false', () => {
      expect(getTierLimits('free').canAdvancedAnalytics).toBe(false);
    });
    it('canFocusMode is true', () => {
      expect(getTierLimits('free').canFocusMode).toBe(true);
    });
    it('allFocusPresets is false', () => {
      expect(getTierLimits('free').allFocusPresets).toBe(false);
    });
    it('canDocumentIngestion is false', () => {
      expect(getTierLimits('free').canDocumentIngestion).toBe(false);
    });
  });

  describe('pro tier', () => {
    it('maxActiveGoals is Infinity', () => {
      expect(getTierLimits('pro').maxActiveGoals).toBe(Infinity);
    });
    it('canExport is true', () => {
      expect(getTierLimits('pro').canExport).toBe(true);
    });
    it('maxExportDays is Infinity', () => {
      expect(getTierLimits('pro').maxExportDays).toBe(Infinity);
    });
    it('advancedRecurrence is true', () => {
      expect(getTierLimits('pro').advancedRecurrence).toBe(true);
    });
    it('canAdvancedAnalytics is true', () => {
      expect(getTierLimits('pro').canAdvancedAnalytics).toBe(true);
    });
    it('canFocusMode is true', () => {
      expect(getTierLimits('pro').canFocusMode).toBe(true);
    });
    it('allFocusPresets is true', () => {
      expect(getTierLimits('pro').allFocusPresets).toBe(true);
    });
    it('canDocumentIngestion is true', () => {
      expect(getTierLimits('pro').canDocumentIngestion).toBe(true);
    });
  });

  describe('unknown tier falls back to free', () => {
    it('canExport is true', () => {
      expect(getTierLimits('unknown').canExport).toBe(true);
    });
    it('canFocusMode is true', () => {
      expect(getTierLimits('unknown').canFocusMode).toBe(true);
    });
    it('allFocusPresets is false', () => {
      expect(getTierLimits('unknown').allFocusPresets).toBe(false);
    });
    it('advancedRecurrence is false', () => {
      expect(getTierLimits('unknown').advancedRecurrence).toBe(false);
    });
    it('canAdvancedAnalytics is false', () => {
      expect(getTierLimits('unknown').canAdvancedAnalytics).toBe(false);
    });
    it('maxActiveGoals is 1', () => {
      expect(getTierLimits('unknown').maxActiveGoals).toBe(1);
    });
    it('maxExportDays is 30', () => {
      expect(getTierLimits('unknown').maxExportDays).toBe(30);
    });
  });
});

describe('TIER_LIMITS constant', () => {
  it('free object has all expected keys', () => {
    const keys = Object.keys(TIER_LIMITS.free);
    expect(keys).toEqual(
      expect.arrayContaining([
        'maxActiveGoals',
        'canExport',
        'maxExportDays',
        'advancedRecurrence',
        'canAdvancedAnalytics',
        'canFocusMode',
        'allFocusPresets',
        'canDocumentIngestion',
      ]),
    );
    expect(keys).toHaveLength(8);
  });

  it('pro object has all expected keys', () => {
    const keys = Object.keys(TIER_LIMITS.pro);
    expect(keys).toEqual(
      expect.arrayContaining([
        'maxActiveGoals',
        'canExport',
        'maxExportDays',
        'advancedRecurrence',
        'canAdvancedAnalytics',
        'canFocusMode',
        'allFocusPresets',
        'canDocumentIngestion',
      ]),
    );
    expect(keys).toHaveLength(8);
  });

  it('free tier has gated boolean features set to false', () => {
    expect(TIER_LIMITS.free).toMatchObject({
      advancedRecurrence: false,
      canAdvancedAnalytics: false,
      allFocusPresets: false,
      canDocumentIngestion: false,
    });
  });

  it('pro tier has all boolean gates set to true', () => {
    expect(TIER_LIMITS.pro).toMatchObject({
      canExport: true,
      advancedRecurrence: true,
      canAdvancedAnalytics: true,
      canFocusMode: true,
      allFocusPresets: true,
      canDocumentIngestion: true,
    });
  });

  it('free tier matches expected snapshot', () => {
    expect(TIER_LIMITS.free).toEqual({
      maxActiveGoals: 1,
      canExport: true,
      maxExportDays: 30,
      advancedRecurrence: false,
      canAdvancedAnalytics: false,
      canFocusMode: true,
      allFocusPresets: false,
      canDocumentIngestion: false,
    });
  });

  it('pro tier matches expected snapshot', () => {
    expect(TIER_LIMITS.pro).toEqual({
      maxActiveGoals: Infinity,
      canExport: true,
      maxExportDays: Infinity,
      advancedRecurrence: true,
      canAdvancedAnalytics: true,
      canFocusMode: true,
      allFocusPresets: true,
      canDocumentIngestion: true,
    });
  });
});
