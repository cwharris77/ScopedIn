export function StatCard({
  label,
  value,
  subtext,
  trend,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: { value: number; label: string };
}) {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        {label}
      </p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-[--color-text]">{value}</p>
      {trend != null && (
        <p
          className={[
            'mt-1 text-xs font-medium',
            trend.value >= 0 ? 'text-emerald-400' : 'text-red-400',
          ].join(' ')}>
          {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)} {trend.label}
        </p>
      )}
      {subtext != null && <p className="mt-0.5 text-xs text-[--color-text-muted]">{subtext}</p>}
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <div className="h-3 w-24 animate-pulse rounded bg-[--color-border]" />
      <div className="mt-3 h-8 w-20 animate-pulse rounded bg-[--color-border]" />
    </div>
  );
}
