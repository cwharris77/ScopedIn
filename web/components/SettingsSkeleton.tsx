/**
 * Skeleton shown while SettingsContent loads. Improves FCP by rendering
 * immediately instead of blank screen.
 */
export function SettingsSkeleton() {
  return (
    <div className="animate-pulse space-y-8">
      <div className="h-9 w-32 rounded bg-background-secondary" />
      <div>
        <div className="mb-2 h-4 w-16 rounded bg-background-secondary" />
        <div className="mb-2 h-4 w-64 rounded bg-background-secondary" />
        <div className="rounded-xl bg-background-secondary p-4">
          <div className="mb-3 flex gap-2">
            <div className="h-9 w-24 rounded-lg bg-background" />
            <div className="h-9 w-24 rounded-lg bg-background" />
          </div>
          <div className="flex gap-2">
            <div className="h-10 flex-1 rounded-lg bg-background" />
            <div className="h-10 w-24 rounded-lg bg-background" />
          </div>
        </div>
      </div>
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="mb-4 h-6 w-24 rounded bg-background-secondary" />
        <div className="h-4 w-48 rounded bg-background-secondary" />
      </div>
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="mb-4 h-6 w-20 rounded bg-background-secondary" />
        <div className="h-10 w-32 rounded-lg bg-background" />
      </div>
    </div>
  );
}
