export function SignupFunnel({ steps }: { steps: Array<{ label: string; count: number }> }) {
  const max = steps[0]?.count || 1;
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        Signup Funnel (30d)
      </p>
      <div className="space-y-3">
        {steps.map(({ label, count }, i) => {
          const pct = max > 0 ? Math.round((count / max) * 100) : 0;
          const convPct =
            i > 0 && steps[i - 1].count > 0 ? Math.round((count / steps[i - 1].count) * 100) : null;
          return (
            <div key={label}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[--color-text]">{label}</span>
                <span className="tabular-nums text-[--color-text-muted]">
                  {count.toLocaleString()}
                  {convPct != null && <span className="ml-2 text-emerald-400">({convPct}%)</span>}
                </span>
              </div>
              <div className="rounded-full bg-[--color-border]" style={{ height: 8 }}>
                <div
                  className="rounded-full bg-[--color-primary] transition-all"
                  style={{ width: `${pct}%`, height: 8 }}
                />
              </div>
            </div>
          );
        })}
        {steps.length === 0 && <p className="text-xs text-[--color-text-muted]">No data yet</p>}
      </div>
    </div>
  );
}
