import { SupportForm } from '@/components/SupportForm';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Send feedback — ScopedIn',
  description: 'Share product feedback and ideas for ScopedIn.',
};

export default function FeedbackPage() {
  return (
    <div className="min-h-screen bg-background">
      <SupportForm
        kind="feedback"
        title="Send feedback"
        description="Tell us what would make ScopedIn better for you."
      />
    </div>
  );
}
