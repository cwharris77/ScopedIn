export type DateRangeOption = 'week' | 'month' | 'year';

export interface DateRange {
  start: Date;
  end: Date;
}

/**
 * Get start/end dates for a range relative to now.
 * - week: last 7 days
 * - month: last 30 days
 * - year: last 365 days
 */
export function getDateRangeForPeriod(period: DateRangeOption): DateRange {
  const end = new Date();
  const start = new Date();

  switch (period) {
    case 'week':
      start.setDate(start.getDate() - 7);
      break;
    case 'month':
      start.setDate(start.getDate() - 30);
      break;
    case 'year':
      start.setDate(start.getDate() - 365);
      break;
  }

  return { start, end };
}
