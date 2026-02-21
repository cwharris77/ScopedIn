'use client';

import { useCompletedTasksInRange } from '@/hooks/useCompletedTasksInRange';
import { Task } from '@shared/types';
import {
  perTaskAccuracyTrend,
  groupedByDaysTrend,
  monthlyAccuracyTrend,
  type TrendPoint,
} from '@shared/utils/trends';
import { calculatePerTaskAccuracy } from '@shared/utils/accuracy';
import { getDateRangeForPeriod, type DateRangeOption } from '@shared/utils/dateRange';
import { useState, useMemo, useRef, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Info } from 'lucide-react';
import { SegmentPicker, type SegmentOption } from './SegmentPicker';

type Props = {
  tasks: Task[];
};

const RANGE_OPTIONS: SegmentOption<DateRangeOption>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

const RANGE_TOOLTIPS: Record<DateRangeOption, string> = {
  week: 'One point per task. Each point shows that task\'s scoping accuracy.',
  month: 'Tasks grouped into 3-day buckets. Each point shows accuracy for that period.',
  year: 'Tasks grouped by month. Each point shows accuracy for that month\'s completed tasks.',
};

export function AccuracyTrend({ tasks: completedTasks }: Props) {
  const [range, setRange] = useState<DateRangeOption>('month');
  const [showTooltip, setShowTooltip] = useState(false);

  const { tasks, loading: rangeLoading } = useCompletedTasksInRange(completedTasks, range);

  const overallAccuracy = useMemo(() => calculatePerTaskAccuracy(tasks), [tasks]);

  const data: TrendPoint[] = useMemo(() => {
    if (range === 'week') return perTaskAccuracyTrend(tasks);
    if (range === 'month') {
      const { start } = getDateRangeForPeriod('month');
      return groupedByDaysTrend(tasks, start, 3);
    }
    return monthlyAccuracyTrend(tasks);
  }, [tasks, range]);

  const chartData = rangeLoading && data.length === 0 ? [] : data;
  const lastStableRef = useRef<{ data: TrendPoint[]; overall: number }>({ data: [], overall: 0 });
  useEffect(() => {
    if (chartData.length > 0) lastStableRef.current = { data: chartData, overall: overallAccuracy };
  }, [chartData, overallAccuracy]);
  const useStale = rangeLoading && chartData.length === 0;
  const displayData = useStale ? lastStableRef.current.data : chartData;
  const displayAccuracy = useStale ? lastStableRef.current.overall : overallAccuracy;
  const hasData = displayData.length > 0;

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">Accuracy Trend</h2>
        <div
          className="relative"
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}>
          <button
            type="button"
            className="text-text-muted hover:text-text-secondary transition-colors p-1 -mr-1"
            aria-label="View calculation info">
            <Info size={16} />
          </button>
          {showTooltip && (
            <div
              className="absolute bottom-full right-0 mb-1 z-10 w-64 rounded-lg border border-border bg-background px-3 py-2 text-xs text-white shadow-lg"
              role="tooltip">
              {RANGE_TOOLTIPS[range]}
            </div>
          )}
        </div>
      </div>

      {!rangeLoading && !hasData ? (
        <div className="flex h-[250px] items-center justify-center text-text-muted text-sm">
          No data available for this time range
        </div>
      ) : (
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={displayData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 12 }} />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: '#9ca3af', fontSize: 12 }}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            cursor={{ stroke: 'rgba(255,255,255,0.1)' }}
            contentStyle={{
              backgroundColor: '#1f2937',
              border: '1px solid #433e3f',
              borderRadius: '8px',
            }}
            labelStyle={{ color: '#f3f4f6' }}
            formatter={(value, _name, props) => {
              const point = props.payload as unknown as TrendPoint;
              return [
                `${value}% (${point.taskCount} task${point.taskCount !== 1 ? 's' : ''})`,
                'Accuracy',
              ];
            }}
          />
          <ReferenceLine
            y={displayAccuracy}
            stroke="#6b7280"
            strokeDasharray="6 4"
            label={{
              value: `Avg ${displayAccuracy}%`,
              fill: '#6b7280',
              fontSize: 11,
              position: 'right',
            }}
          />
          <Line
            type="monotone"
            dataKey="accuracy"
            stroke="#087f8c"
            strokeWidth={2}
            dot={{ fill: '#087f8c', r: 4 }}
            activeDot={{ fill: '#0a9dae', r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
      )}

      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="text-text-muted shrink-0 text-xs">
          {rangeLoading ? 'Loading year data…' : ''}
        </span>
        <SegmentPicker
          options={RANGE_OPTIONS}
          value={range}
          onChange={setRange}
          className="w-auto min-w-[140px] shrink-0"
        />
      </div>
    </div>
  );
}
