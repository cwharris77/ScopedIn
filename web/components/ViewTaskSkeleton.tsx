/**
 * Skeleton shown while ViewTaskContent loads. Improves FCP by rendering
 * immediately instead of blank screen.
 */
export function ViewTaskSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-background-secondary" />
        <div className="h-8 w-48 rounded bg-background-secondary" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="h-8 w-20 rounded-lg bg-background-secondary" />
        <div className="h-8 w-24 rounded-lg bg-background-secondary" />
        <div className="h-8 w-16 rounded-lg bg-background-secondary" />
      </div>
      <div className="h-24 rounded-xl bg-background-secondary" />
      <div>
        <div className="mb-2 h-4 w-24 rounded bg-background-secondary" />
        <div className="h-4 w-full rounded bg-background-secondary" />
      </div>
      <div>
        <div className="mb-2 h-4 w-32 rounded bg-background-secondary" />
        <div className="space-y-2">
          <div className="h-12 rounded-lg bg-background-secondary" />
          <div className="h-12 rounded-lg bg-background-secondary" />
        </div>
      </div>
    </div>
  );
}
