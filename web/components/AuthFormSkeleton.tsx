/**
 * Skeleton shown while login/signup forms load. Centered card layout.
 */
export function AuthFormSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md animate-pulse rounded-xl bg-background-secondary p-8">
        <div className="mb-6 h-8 w-32 rounded bg-background" />
        <div className="space-y-4">
          <div className="h-11 w-full rounded-lg bg-background" />
          <div className="h-11 w-full rounded-lg bg-background" />
          <div className="h-11 w-full rounded-lg bg-primary/30" />
        </div>
        <div className="mt-6 flex gap-4">
          <div className="h-11 flex-1 rounded-lg bg-background" />
          <div className="h-11 flex-1 rounded-lg bg-background" />
        </div>
      </div>
    </div>
  );
}
