/**
 * Skeleton shown while TasksPageContent loads. Improves FCP by rendering
 * immediately instead of blank screen.
 */
export function TasksPageSkeleton() {
  return (
    <div className="mx-auto max-w-4xl animate-pulse">
      <div className="mb-8 flex items-center justify-between">
        <div className="h-9 w-32 rounded bg-background-secondary" />
        <div className="h-10 w-24 rounded-lg bg-background-secondary" />
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        <div className="h-8 w-20 rounded-lg bg-background-secondary" />
        <div className="h-8 w-24 rounded-lg bg-background-secondary" />
        <div className="h-8 w-16 rounded-lg bg-background-secondary" />
      </div>
      <section className="mt-6 space-y-4">
        <div className="h-4 w-24 rounded bg-background-secondary" />
        <div className="h-20 rounded-xl bg-background-secondary" />
        <div className="h-20 rounded-xl bg-background-secondary" />
        <div className="h-20 rounded-xl bg-background-secondary" />
      </section>
    </div>
  );
}
