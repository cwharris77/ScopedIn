/**
 * Skeleton shown while DeleteAccountContent loads. Improves FCP.
 */
export function DeleteAccountSkeleton() {
  return (
    <div className="min-h-screen animate-pulse bg-background">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <div className="mb-2 h-9 w-48 rounded bg-background-secondary" />
        <div className="mb-8 h-5 w-64 rounded bg-background-secondary" />
        <div className="space-y-8">
          <div>
            <div className="mb-4 h-6 w-56 rounded bg-background-secondary" />
            <div className="h-4 w-full rounded bg-background-secondary" />
            <div className="mt-2 h-4 w-2/3 rounded bg-background-secondary" />
          </div>
          <div>
            <div className="mb-4 h-6 w-40 rounded bg-background-secondary" />
            <div className="h-4 w-full rounded bg-background-secondary" />
          </div>
          <div className="h-12 w-48 rounded-lg bg-background-secondary" />
        </div>
      </div>
    </div>
  );
}
