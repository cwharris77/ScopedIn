'use client';

import { useCompletedTasksInRange } from '@/hooks/useCompletedTasksInRange';
import { Task } from '@shared/types';
import { weeklyAccuracyTrend, rollingAccuracyTrend, type TrendPoint } from '@shared/utils/trends';
import { calculatePerTaskAccuracy } from '@shared/utils/accuracy';
import type { DateRangeOption } from '@shared/utils/dateRange';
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
import { SegmentPicker, type SegmentOption } from './SegmentPicker';

type Props = {
  tasks: Task[];
};

type View = 'weekly' | 'rolling';

const RANGE_OPTIONS: SegmentOption<DateRangeOption>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

export function AccuracyTrend({ tasks: completedTasks }: Props) {
  const [view, setView] = useState<View>('weekly');
  const [range, setRange] = useState<DateRangeOption>('month');

  const { tasks, loading: rangeLoading } = useCompletedTasksInRange(completedTasks, range);

  const overallAccuracy = useMemo(() => calculatePerTaskAccuracy(tasks), [tasks]);

  const data: TrendPoint[] = useMemo(() => {
    if (view === 'weekly') return weeklyAccuracyTrend(tasks);
    return rollingAccuracyTrend(tasks, 10);
  }, [tasks, view]);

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
        <div className="flex rounded-lg bg-background overflow-hidden">
          <button
            onClick={() => setView('weekly')}
            className={`px-3 py-1.5 text-sm font-medium transition ${
              view === 'weekly' ? 'bg-primary text-white' : 'text-text-secondary hover:text-white'
            }`}>
            Weekly
          </button>
          <button
            onClick={() => setView('rolling')}
            className={`px-3 py-1.5 text-sm font-medium transition ${
              view === 'rolling' ? 'bg-primary text-white' : 'text-text-secondary hover:text-white'
            }`}>
            Rolling
          </button>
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
