'use client';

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
      <main className="min-h-screen overflow-y-auto p-4 md:ml-64 md:p-8">
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open menu"
          className="text-text-secondary hover:text-primary mb-4 inline-flex items-center gap-2 rounded-lg p-2 transition md:hidden">
          <Menu size={24} />
        </button>
        {children}
      </main>
    </div>
  );
}
