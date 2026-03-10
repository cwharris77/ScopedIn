/**
 * Skeleton shown while AnalyticsContent loads. Improves FCP by rendering
 * immediately instead of blank screen.
 */
export function AnalyticsSkeleton() {
  return (
    <div className="animate-pulse space-y-8">
      <div className="h-9 w-32 rounded bg-background-secondary" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-40 rounded-xl bg-background-secondary" />
        <div className="h-40 rounded-xl bg-background-secondary" />
      </div>
      <div className="h-24 rounded-xl bg-background-secondary" />
      <div className="h-64 rounded-xl bg-background-secondary" />
      <div className="h-64 rounded-xl bg-background-secondary" />
      <div className="h-32 rounded-xl bg-background-secondary" />
      <div className="h-24 rounded-xl bg-background-secondary" />
    </div>
  );
}
