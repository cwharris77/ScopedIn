/**
 * Skeleton shown while EditTaskContent loads. Improves FCP by rendering
 * immediately instead of blank screen.
 */
export function EditTaskSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-background-secondary" />
        <div className="h-8 w-40 rounded bg-background-secondary" />
      </div>
      <div className="space-y-4">
        <div>
          <div className="mb-2 h-4 w-16 rounded bg-background-secondary" />
          <div className="h-11 w-full rounded-lg bg-background-secondary" />
        </div>
        <div>
          <div className="mb-2 h-4 w-24 rounded bg-background-secondary" />
          <div className="h-24 w-full rounded-lg bg-background-secondary" />
        </div>
        <div className="flex gap-4">
          <div className="flex-1">
            <div className="mb-2 h-4 w-20 rounded bg-background-secondary" />
            <div className="h-10 w-full rounded-lg bg-background-secondary" />
          </div>
          <div className="flex-1">
            <div className="mb-2 h-4 w-24 rounded bg-background-secondary" />
            <div className="h-10 w-full rounded-lg bg-background-secondary" />
          </div>
        </div>
      </div>
    </div>
  );
}
