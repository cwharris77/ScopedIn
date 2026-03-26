'use client';

import { OnboardingBanner } from '@/components/OnboardingBanner';
import { Menu } from 'lucide-react';
import { useState } from 'react';
import dynamic from 'next/dynamic';

const Sidebar = dynamic(() => import('@/components/Sidebar').then((mod) => mod.Sidebar), {
  ssr: false,
});

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <main className="min-h-screen p-4 md:ml-64 md:p-8">
        {/* Mobile menu button — sticky so it's always reachable while scrolling */}
        <div className="bg-background sticky top-0 z-30 -mx-4 mb-4 px-4 py-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="text-text-secondary hover:text-primary inline-flex items-center gap-2 rounded-lg p-2 transition">
            <Menu size={24} />
          </button>
        </div>
        <OnboardingBanner />
        {children}
      </main>
    </div>
  );
}
