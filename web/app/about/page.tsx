import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About - ScopedIn',
  description:
    'ScopedIn helps you track task estimates vs. actual time so you can get better at scoping work.',
};

const TICKER_ITEMS = [
  { task: 'Write Q2 investor update', est: '1h', actual: '2h 20m' },
  { task: 'Fix memory leak', est: '45m', actual: '38m' },
  { task: 'Edit wedding video rough cut', est: '3h', actual: '5h 10m' },
  { task: 'Grocery run + meal prep', est: '1h', actual: '55m' },
  { task: 'Redesign client logo', est: '2h', actual: '1h 44m' },
  { task: 'File quarterly taxes', est: '2h', actual: '4h 30m' },
  { task: 'Draft freelance contract', est: '30m', actual: '28m' },
  { task: 'Build landing page', est: '4h', actual: '6h 15m' },
  { task: 'Respond to client emails', est: '20m', actual: '18m' },
  { task: 'Set up home office desk', est: '1h', actual: '2h 40m' },
  { task: 'Record podcast intro', est: '30m', actual: '25m' },
  { task: 'Plan team offsite agenda', est: '1h', actual: '1h 50m' },
  { task: 'Debug checkout flow', est: '2h', actual: '1h 48m' },
  { task: 'Write blog post draft', est: '1h 30m', actual: '3h 05m' },
];

const FEATURES = [
  {
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round">
        <circle cx="9" cy="9" r="7" />
        <polyline points="9,5 9,9 12,11" />
      </svg>
    ),
    title: 'Estimate vs. Actual — Side by Side',
    description:
      'Log how long you think a task will take, then record the actual time. Every task shows both numbers so the gap is never hidden.',
  },
  {
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="M9 2L11 7H16L12 10.5L13.5 16L9 13L4.5 16L6 10.5L2 7H7Z" />
      </svg>
    ),
    title: 'AI-Powered Insights',
    description:
      'Automatically surface patterns in your estimation habits. See which project types, tags, or times of day trip you up — and which ones you nail.',
  },
  {
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round">
        <rect x="2" y="10" width="3" height="6" />
        <rect x="7.5" y="6" width="3" height="10" />
        <rect x="13" y="2" width="3" height="14" />
      </svg>
    ),
    title: 'Analytics & Accuracy Trends',
    description:
      'Visual charts that track your estimation accuracy over time. Watch yourself improve week by week.',
  },
  {
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="M3 5h9M3 9h6M3 13h4" />
        <polyline points="12,9 14,11 17,7" />
      </svg>
    ),
    title: 'Projects & Tags',
    description:
      'Organize tasks by project and tag. See which types of work you estimate well — and which ones trip you up.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Create Tasks',
    description: 'Add tasks with your best time estimate before you start working.',
  },
  {
    number: '02',
    title: 'Complete & Log',
    description: 'When you finish, record how long it actually took.',
  },
  {
    number: '03',
    title: 'Get Insights',
    description: 'Review your accuracy trends and AI-generated insights to improve over time.',
  },
];

export default function AboutPage() {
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

      {/* Announcement bar */}
      <div className="border-b border-border bg-background-secondary/50 py-2 text-center text-xs text-text-muted">
        <span className="font-medium uppercase tracking-widest text-primary">Mobile</span>
        <span className="mx-2 text-border">·</span>
        Android in closed testing · iOS coming soon
        <span className="mx-2 text-border">·</span>
        <Link
          href="/mobile"
          className="underline underline-offset-2 hover:text-text-primary transition-colors">
          Learn more
        </Link>
      </div>

      {/* Hero */}
      <section className="mx-auto w-full max-w-4xl px-6 pt-16 pb-12 text-center">
        <p className="animate-fade-in mb-4 text-xs font-medium uppercase tracking-widest text-text-muted">
          Task &amp; Time Intelligence
        </p>
        <h1 className="animate-fade-in-delay-1 mb-4 text-4xl font-bold leading-tight tracking-tight text-text-primary sm:text-5xl md:text-6xl">
          You said <span className="font-mono text-text-primary">30 min.</span>
          <br />
          It took <span className="font-mono text-red-400">2 hours.</span>
        </h1>
        <p
          className="animate-fade-in-delay-2 mx-auto mb-8 max-w-xl text-lg leading-relaxed text-balance"
          style={{ textWrap: 'balance' } as React.CSSProperties}>
          Track every estimate against reality. Let AI surface the patterns so you can stop being
          surprised week after week.
        </p>

        {/* Visual proof card */}
        <div className="animate-fade-in-delay-2 mx-auto mb-10 max-w-sm rounded border border-border bg-background-secondary p-5 text-left">
          <p className="mb-3 text-xs font-medium uppercase tracking-widest text-text-muted">
            Example task
          </p>
          <p className="mb-4 text-sm font-semibold text-text-primary">Write the project proposal</p>
          <div className="flex items-start gap-6">
            <div>
              <p className="mb-1 text-xs text-text-muted">Estimated</p>
              <p className="font-mono text-lg font-bold text-text-secondary">30 min</p>
            </div>
            <div className="mt-3 text-text-muted">→</div>
            <div>
              <p className="mb-1 text-xs text-text-muted">Actual</p>
              <p className="font-mono text-lg font-bold text-red-400">2h 15m</p>
            </div>
            <div className="ml-auto">
              <p className="mb-1 text-xs text-text-muted">Off by</p>
              <p className="font-mono text-lg font-bold text-red-400">4.5×</p>
            </div>
          </div>
        </div>

        {/* CTAs */}
        <div className="animate-fade-in-delay-2 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/signup"
            className="min-h-11 inline-flex items-center rounded bg-primary px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-light">
            Start Free →
          </Link>
          <a
            href="https://demo.scopedin.app"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-11 inline-flex items-center rounded border border-border px-6 py-2.5 text-sm font-semibold text-text-secondary transition-colors hover:border-primary hover:text-primary">
            Live Demo ↗
          </a>
        </div>
      </section>

      {/* Marquee ticker */}
      <div className="border-y border-border bg-background-secondary/30 py-4">
        <p className="mb-3 text-center text-xs font-medium uppercase tracking-widest text-text-muted">
          Recently completed
        </p>
        <div
          className="overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
          }}>
          <div className="flex animate-marquee gap-3">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
              <div
                key={i}
                className="inline-flex shrink-0 items-center gap-3 rounded border border-border bg-background-secondary px-4 py-2 text-sm whitespace-nowrap">
                <span className="text-text-secondary">{item.task}</span>
                <span className="font-mono text-xs text-text-muted">
                  est {item.est} · actual {item.actual}
                </span>
                <span className="font-semibold text-primary">✓</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Why ScopedIn */}
      <section className="mx-auto max-w-4xl px-6 pt-16 pb-8 text-center">
        <h2 className="mb-4 text-2xl font-semibold text-text-primary">Why ScopedIn?</h2>
        <p
          className="mx-auto max-w-2xl leading-relaxed"
          style={{ textWrap: 'balance' } as React.CSSProperties}>
          Most people never improve at scoping because they never track the gap. ScopedIn is a task
          manager built around that gap — log your estimate, time the actual work, and let AI
          surface the patterns so you can stop being surprised week after week.
        </p>
      </section>

      {/* Key Features */}
      <section className="mx-auto max-w-4xl px-6 py-8">
        <h2 className="mb-8 text-center text-2xl font-semibold text-text-primary">Key Features</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded border border-border bg-background-secondary p-6 transition-colors hover:border-primary/40">
              <div className="mb-3 text-text-muted">{feature.icon}</div>
              <h3 className="mb-2 text-base font-semibold text-text-primary">{feature.title}</h3>
              <p className="text-sm leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-3xl px-6 py-8">
        <h2 className="mb-8 text-center text-2xl font-semibold text-text-primary">How It Works</h2>
        {/* Desktop: number row */}
        <div className="mb-6 hidden md:grid md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="flex justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded border border-primary bg-primary/10 font-mono text-sm font-bold text-primary">
                {step.number}
              </div>
            </div>
          ))}
        </div>
        {/* Desktop: text row */}
        <div className="mb-8 hidden md:grid md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="px-4 text-center">
              <h3 className="mb-1 font-semibold text-text-primary">{step.title}</h3>
              <p className="text-sm leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
        {/* Mobile: vertical list */}
        <div className="flex flex-col gap-6 md:hidden">
          {STEPS.map((step) => (
            <div key={step.number} className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-primary bg-primary/10 font-mono text-sm font-bold text-primary">
                {step.number}
              </div>
              <div>
                <h3 className="mb-1 font-semibold text-text-primary">{step.title}</h3>
                <p className="text-sm leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Footer */}
      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="mb-2 text-xs font-medium uppercase tracking-widest text-text-muted">
          Get started
        </p>
        <h2 className="mb-3 text-3xl font-bold text-text-primary">
          Stop guessing. Start measuring.
        </h2>
        <p className="mb-8 text-balance">
          Free to start. No credit card. Web now, Android coming soon.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/signup"
            className="min-h-11 inline-flex items-center rounded bg-primary px-8 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-light">
            Sign Up Free →
          </Link>
          <a
            href="https://demo.scopedin.app"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-11 inline-flex items-center rounded border border-border px-8 py-2.5 text-sm font-semibold text-text-secondary transition-colors hover:border-primary hover:text-primary">
            See Demo ↗
          </a>
        </div>
      </section>

      <footer className="mt-auto border-t border-border bg-background-secondary/30">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 sm:px-6">
          <p className="text-center text-sm text-text-muted">
            <span className="font-medium text-text-secondary">Want to test the Android app?</span>{' '}
            We&apos;re looking for beta testers —{' '}
            <a
              href={getSupportMailtoUrl({ subject: 'Android Beta Testing' })}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:text-primary-light transition-colors">
              email us to join
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="https://x.com/cooper_harris77"
              target="_blank"
              rel="noopener noreferrer me"
              className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:border-primary/50 hover:text-text-primary">
              <svg
                className="h-4 w-4 shrink-0 text-text-primary"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden>
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              <span>@cooper_harris77</span>
            </a>
            <a
              href={getSupportMailtoUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:border-primary/50 hover:text-text-primary">
              <svg
                className="h-4 w-4 shrink-0 text-text-primary"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden>
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <span>{SUPPORT_EMAIL}</span>
            </a>
          </div>
          <p className="text-center text-xs text-text-muted">
            Updates on X · Questions &amp; support by email
          </p>
        </div>
      </footer>
    </div>
  );
}
