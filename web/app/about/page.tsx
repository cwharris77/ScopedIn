import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About - ScopedIn',
  description:
    'ScopedIn helps you track task estimates vs. actual time so you can get better at scoping work.',
};

const features = [
  {
    title: 'Estimate vs. Actual — Side by Side',
    description:
      'Log how long you think a task will take, then record the actual time. Every task shows both numbers so the gap is never hidden.',
  },
  {
    title: 'AI-Powered Insights',
    description:
      'Automatically surface patterns in your estimation habits. See which project types, tags, or times of day trip you up — and which ones you nail.',
  },
  {
    title: 'Analytics & Accuracy Trends',
    description:
      'Visual charts that track your estimation accuracy over time. Watch yourself improve week by week.',
  },
  {
    title: 'Projects & Tags',
    description:
      'Organize tasks by project and tag. See which types of work you estimate well — and which ones trip you up.',
  },
];

const steps = [
  {
    number: '1',
    title: 'Create Tasks',
    description: 'Add tasks with your best time estimate before you start working.',
  },
  {
    number: '2',
    title: 'Complete & Log',
    description: 'When you finish, record how long it actually took.',
  },
  {
    number: '3',
    title: 'Get Insights',
    description: 'Review your accuracy trends and AI-generated insights to improve over time.',
  },
];

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col gap-16 bg-background text-gray-300 pb-16">
      {/* Header - Login & Sign up */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/about"
            className="text-lg font-bold text-white transition-colors hover:text-primary sm:text-xl">
            Scoped<span className="text-primary">In</span>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/login"
              className="rounded-lg bg-background-secondary/40 px-3 py-2 text-sm font-semibold text-white/90 transition-colors hover:bg-background-secondary hover:text-white sm:px-4 sm:py-2 sm:text-base">
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-light sm:px-5 sm:py-2.5 sm:text-base">
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero + LCP content combined for faster paint */}
      <section className="mx-auto max-w-4xl px-6 text-center">
        <h1 className="pageheader mb-4">
          Scoped<span className="text-primary">In</span>
        </h1>
        <p className="text-xl text-gray-300 max-w-2xl mx-auto mb-8">
          You said 30 minutes. It took over 2 hours.{' '}
          <span className="text-white font-semibold">Track the gap — and finally close it.</span>
        </p>

        {/* Visual proof: est vs actual */}
        <div className="mx-auto mb-10 max-w-sm rounded-xl border border-border bg-background-secondary p-5 text-left shadow-lg">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-gray-400">
            Example task
          </p>
          <p className="mb-4 text-sm font-semibold text-white">Write the project proposal</p>
          <div className="flex items-start gap-6">
            <div>
              <p className="mb-1 text-xs text-gray-400">Estimated</p>
              <p className="text-lg font-bold text-gray-300">30 min</p>
            </div>
            <div className="mt-3 text-gray-500">&#8594;</div>
            <div>
              <p className="mb-1 text-xs text-gray-400">Actual</p>
              <p className="text-lg font-bold text-red-400">2h 15m</p>
            </div>
            <div className="ml-auto">
              <p className="mb-1 text-xs text-gray-400">Off by</p>
              <p className="text-lg font-bold text-red-400">4.5&times;</p>
            </div>
          </div>
        </div>

        <h2 className="text-2xl font-semibold text-white mb-3">Why ScopedIn?</h2>
        <p className="text-center leading-relaxed max-w-2xl mx-auto">
          Most people never improve at scoping because they never track the gap. ScopedIn is a
          task manager built around that gap — log your estimate, time the actual work, and let AI
          surface the patterns so you can stop being surprised week after week.
        </p>
      </section>

      {/* Key Features */}
      <section className="mx-auto max-w-4xl px-6">
        <h2 className="text-2xl font-semibold text-white mb-8 text-center">Key Features</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl bg-background-secondary p-6 border border-border">
              <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
              <p className="text-sm leading-relaxed text-gray-300">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-3xl px-6">
        <h2 className="text-2xl font-semibold text-white mb-8 text-center">How It Works</h2>
        <div className="flex flex-col md:flex-row gap-8 justify-center">
          {steps.map((step) => (
            <div key={step.number} className="flex-1 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-xl font-bold text-white">
                {step.number}
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{step.title}</h3>
              <p className="text-sm leading-relaxed text-gray-300">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Footer */}
      <section className="mx-auto max-w-3xl px-6 text-center">
        <h2 className="text-2xl font-semibold text-white mb-4">Ready to improve your estimates?</h2>
        <p className="mb-8">Start tracking your task accuracy today — it&apos;s free.</p>
        <Link
          href="/signup"
          className="inline-block rounded-lg bg-primary px-8 py-3 text-lg font-semibold text-white hover:bg-primary-light transition-colors">
          Sign Up Free
        </Link>
      </section>
    </div>
  );
}
