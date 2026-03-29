import { SupportForm } from '@/components/SupportForm';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact support — ScopedIn',
  description: 'Reach the ScopedIn team for help with your account or the app.',
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background">
      <SupportForm
        kind="support"
        title="Contact support"
        description="Describe your question or issue. We read every message."
      />
    </div>
  );
}
