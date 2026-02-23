export function TopPagesTable({ data }: { data: Array<{ path: string; views: number }> }) {
  const max = data[0]?.views || 1;
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        Top Pages (30d)
      </p>
      <div className="space-y-2">
        {data.map(({ path, views }) => (
          <div key={path} className="flex items-center gap-3">
            <span className="w-48 truncate text-xs text-[--color-text]" title={path}>
              {path}
            </span>
            <div className="flex-1 rounded-full bg-[--color-border]" style={{ height: 6 }}>
              <div
                className="rounded-full bg-[--color-primary]"
                style={{ width: `${(views / max) * 100}%`, height: 6 }}
              />
            </div>
            <span className="w-12 text-right text-xs tabular-nums text-[--color-text-muted]">
              {views.toLocaleString()}
            </span>
          </div>
        ))}
        {data.length === 0 && <p className="text-xs text-[--color-text-muted]">No data yet</p>}
      </div>
    </div>
  );
}
