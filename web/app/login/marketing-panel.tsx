const TICKER_ITEMS = [
  { task: 'Refactor auth service', est: '2h', actual: '1h 52m' },
  { task: 'Ship dashboard redesign', est: '4h', actual: '3h 45m' },
  { task: 'Fix memory leak', est: '45m', actual: '38m' },
  { task: 'Write API docs', est: '3h', actual: '2h 58m' },
  { task: 'Code review session', est: '1h', actual: '55m' },
  { task: 'Deploy to production', est: '30m', actual: '28m' },
  { task: 'Onboard new engineer', est: '2h', actual: '1h 48m' },
  { task: 'Database migration', est: '1h', actual: '47m' },
  { task: 'Set up CI pipeline', est: '3h', actual: '2h 40m' },
  { task: 'Implement dark mode', est: '2h', actual: '1h 55m' },
];

const STATS = [
  { value: '87%', label: 'avg accuracy' },
  { value: '4.2h', label: 'daily focus' },
  { value: '12k+', label: 'tasks tracked' },
];

const ACCURACY_BARS = [
  { day: 'Mon', pct: 92 },
  { day: 'Tue', pct: 81 },
  { day: 'Wed', pct: 95 },
  { day: 'Thu', pct: 87 },
  { day: 'Fri', pct: 83 },
];

function TickerItem({ task, est, actual }: { task: string; est: string; actual: string }) {
  return (
    <div className="inline-flex items-center gap-3 rounded-full border border-border bg-background-tertiary px-4 py-2 text-sm whitespace-nowrap">
      <span className="text-text-secondary">{task}</span>
      <span className="text-text-muted text-xs">
        est {est} · actual {actual}
      </span>
      <span className="font-semibold text-primary">✓</span>
    </div>
  );
}

export function LoginMarketingPanel() {
  return (
    <div className="flex h-full w-full flex-col px-10 py-12">
      {/* Logo + tagline */}
      <div className="mb-10">
        <p className="text-2xl font-bold tracking-tight text-text-primary">ScopedIn</p>
        <p className="mt-1 text-text-muted">Estimate better. Ship faster. Track everything.</p>
      </div>

      {/* Center section */}
      <div className="flex flex-col gap-10">
        {/* Ticker marquee */}
        <div>
          <p className="mb-3 text-xs font-medium uppercase tracking-widest text-text-muted">
            Recently completed
          </p>
          <div
            className="overflow-hidden"
            style={{
              maskImage:
                'linear-gradient(to right, transparent, black 12%, black 88%, transparent)',
            }}>
            <div className="flex animate-marquee gap-3">
              {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
                <TickerItem key={i} task={item.task} est={item.est} actual={item.actual} />
              ))}
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4">
          {STATS.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-background-secondary px-4 py-4">
              <p className="text-2xl font-bold text-text-primary">{stat.value}</p>
              <p className="mt-0.5 text-xs text-text-muted">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Mini app preview */}
        <div className="rounded-2xl border border-border bg-background-secondary p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-text-primary">Estimation Accuracy</p>
            <p className="text-xs text-text-muted">This week</p>
          </div>

          <div className="flex items-end gap-3">
            {/* Ring indicator */}
            <div
              className="relative h-20 w-20 shrink-0 rounded-full"
              style={{
                background: `conic-gradient(var(--color-primary) 87%, var(--color-background-tertiary) 87%)`,
              }}
              aria-label="87% estimation accuracy">
              <div className="absolute inset-[5px] flex items-center justify-center rounded-full bg-background-secondary">
                <span className="text-lg font-bold text-text-primary">87%</span>
              </div>
            </div>

            {/* Bar chart */}
            <div className="flex min-w-0 flex-1 items-end justify-between gap-1.5">
              {ACCURACY_BARS.map((bar) => (
                <div key={bar.day} className="flex flex-col items-center gap-1">
                  <div
                    className="w-8 rounded-t-md"
                    style={{
                      height: `${(bar.pct / 100) * 56}px`,
                      background:
                        bar.pct >= 90 ? 'var(--color-primary)' : 'rgba(8, 127, 140, 0.22)',
                    }}
                  />
                  <span className="text-[10px] text-text-muted">{bar.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
            <p className="text-xs text-text-muted">23 tasks tracked this week</p>
            <p className="text-xs font-medium text-primary">+3% vs last week</p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <p className="mt-auto pt-10 text-xs text-text-muted">
        Time tracking that makes your estimates smarter over time.
      </p>
    </div>
  );
}
