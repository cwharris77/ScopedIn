'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

type DataPoint = { date: string; count: number };

/** SVG text presentation attributes passed to Recharts axis tick renderers. */
type AxisTickStyle = { fill: string; fontSize: number };

const AXIS_STYLE: AxisTickStyle = {
  fill: 'var(--color-text-muted)',
  fontSize: 11,
};
const GRID_COLOR = 'var(--color-border)';
const PRIMARY = '#087f8c';

function shortDate(iso: string) {
  const [, m, d] = iso.split('-');
  return `${parseInt(m)}/${parseInt(d)}`;
}

export function AdminLineChart({ data, label }: { data: DataPoint[]; label: string }) {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        {label}
      </p>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={AXIS_STYLE}
            tickLine={false}
            interval={6} // ~5 labels across 30 data points
          />
          <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: 'var(--color-background)',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              fontSize: 12,
            }}
            labelFormatter={(v) => shortDate(String(v))}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke={PRIMARY}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AdminBarChart({ data, label }: { data: DataPoint[]; label: string }) {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        {label}
      </p>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={AXIS_STYLE}
            tickLine={false}
            interval={6} // ~5 labels across 30 data points
          />
          <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: 'var(--color-background)',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              fontSize: 12,
            }}
            labelFormatter={(v) => shortDate(String(v))}
          />
          <Bar dataKey="count" fill={PRIMARY} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <div className="h-3 w-32 animate-pulse rounded bg-[--color-border]" />
      <div className="mt-4 h-40 animate-pulse rounded bg-[--color-border]" />
    </div>
  );
}
