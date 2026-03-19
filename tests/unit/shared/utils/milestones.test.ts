import { formatMilestoneType } from '@shared/utils/milestones';
import { describe, expect, it } from 'vitest';

describe('formatMilestoneType', () => {
  it('formats weekly hours milestones', () => {
    expect(formatMilestoneType('first_10h_week')).toBe('First time you logged 10h in a week!');
    expect(formatMilestoneType('first_5p5h_week')).toBe('First time you logged 5.5h in a week!');
  });
});
