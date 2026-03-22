import { describe, it, expect } from 'vitest';
import { getCompletionFeedback } from '@shared/utils/completionFeedback';

describe('getCompletionFeedback', () => {
  it('returns null when no estimate', () => {
    expect(getCompletionFeedback({ estimatedMinutes: null, actualMinutes: 20 })).toBeNull();
  });

  it('returns null when no actual time tracked', () => {
    expect(getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: null })).toBeNull();
  });

  it('praises accurate estimate (within 20%)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: 34 });
    expect(msg).toContain('Spot on');
  });

  it('flags underestimate (actual >= 2x estimate)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: 60 });
    expect(msg).toContain('twice');
  });

  it('notes slight overestimate (actual 50-80% of estimate)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 60, actualMinutes: 40 });
    // ratio = 0.67, falls in "slightly ahead" branch
    expect(msg).toContain('ahead');
  });

  it('flags moderate underestimate (actual 1.2x–2x estimate)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: 45 });
    // ratio = 1.5, falls in "took X% longer" branch
    expect(msg).toContain('50%');
    expect(msg).toContain('longer');
  });

  it('flags overestimate (actual < 50% of estimate)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 60, actualMinutes: 20 });
    expect(msg).toContain('faster');
  });

  it('uses tag in message when provided', () => {
    const msg = getCompletionFeedback({
      estimatedMinutes: 30,
      actualMinutes: 60,
      primaryTag: 'design',
    });
    expect(msg).toContain('design');
  });
});
