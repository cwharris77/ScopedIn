'use client';

const VERCEL_ANALYTICS_URL =
  process.env.NEXT_PUBLIC_VERCEL_ANALYTICS_URL ?? 'https://vercel.com/dashboard';

export function VercelAnalyticsCard() {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        Vercel Analytics
      </p>
      <p className="mt-2 text-sm text-[--color-text]">
        Web Vitals, page views, and custom events. Data is available in the Vercel dashboard.
      </p>
      <a
        href={VERCEL_ANALYTICS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[--color-primary] hover:underline">
        Open Vercel Dashboard
        <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
          />
        </svg>
      </a>
    </div>
  );
}
