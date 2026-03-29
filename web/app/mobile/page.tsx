import { getSupportMailtoUrl } from '@shared/constants/support';
import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Mobile Apps - ScopedIn',
  description: 'ScopedIn on Android and iOS — current availability and what to expect.',
};

export default function MobilePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-text-secondary">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/about"
            className="text-lg font-bold text-text-primary transition-colors hover:text-primary sm:text-xl">
            Scoped<span className="text-primary">In</span>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/login"
              className="min-h-11 min-w-11 inline-flex items-center justify-center rounded px-3 py-2 text-sm font-semibold text-text-secondary transition-colors hover:text-text-primary sm:px-4">
              Log in
            </Link>
            <Link
              href="/signup"
              className="min-h-11 inline-flex items-center rounded bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-light sm:px-5">
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <Link
          href="/about"
          className="mb-10 inline-flex items-center gap-1.5 text-sm text-text-muted transition-colors hover:text-text-primary">
          ← Back
        </Link>

        <h1 className="mb-3 text-3xl font-bold tracking-tight text-text-primary">
          ScopedIn on Mobile
        </h1>
        <p className="mb-12 text-balance leading-relaxed">
          The full ScopedIn experience — estimate, track, and improve — in your pocket.
        </p>

        <div className="flex flex-col gap-6">
          {/* Android */}
          <div className="rounded border border-border bg-background-secondary p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="rounded bg-primary/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                Android
              </span>
              <span className="text-xs text-text-muted">Closed testing</span>
            </div>
            <h2 className="mb-2 text-lg font-semibold text-text-primary">In closed testing</h2>
            <p className="text-sm leading-relaxed">
              The Android app is built and running. We&apos;re looking for testers to try it out
              before the wider release — if you&apos;re interested, email us and we&apos;ll get you
              in.
            </p>
            <a
              href={getSupportMailtoUrl({ subject: 'Android Beta Testing' })}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center rounded bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-light">
              Email us to join the beta
            </a>
          </div>

          {/* iOS */}
          <div className="rounded border border-border bg-background-secondary p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="rounded bg-background-tertiary px-2.5 py-1 text-xs font-semibold uppercase tracking-widest text-text-muted">
                iOS
              </span>
              <span className="text-xs text-text-muted">Coming soon</span>
            </div>
            <h2 className="mb-2 text-lg font-semibold text-text-primary">Coming soon</h2>
            <p className="mb-4 text-sm leading-relaxed">
              iOS is on the roadmap. We&apos;re focused on getting the Android release right first,
              then bringing the same experience to iPhone and iPad.
            </p>
            <a
              href={getSupportMailtoUrl({ subject: 'iOS Beta Interest' })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded border border-border px-5 py-2 text-sm font-semibold text-text-secondary transition-colors hover:border-primary hover:text-primary">
              Register interest
            </a>
            <p className="mt-3 text-xs text-text-muted">
              iOS isn&apos;t live yet — we&apos;ll add you to the beta list when it launches.
            </p>
          </div>

          {/* Web */}
          <div className="rounded border border-border bg-background-secondary p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="rounded bg-primary/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                Web
              </span>
              <span className="text-xs text-text-muted">Available now</span>
            </div>
            <h2 className="mb-2 text-lg font-semibold text-text-primary">Available now</h2>
            <p className="text-sm leading-relaxed">
              ScopedIn works great in any browser today — desktop, tablet, or mobile web. Start
              tracking estimates right now while you wait for the native apps.
            </p>
            <a
              href="https://demo.scopedin.app"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center rounded border border-border px-5 py-2 text-sm font-semibold text-text-secondary transition-colors hover:border-primary hover:text-primary">
              Try the demo ↗
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
