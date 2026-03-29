'use client';

import { getSupportMailtoUrl } from '@shared/constants/support';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import {
  BarChart3,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

const navItems = [
  { href: '/', label: 'Tasks', icon: LayoutDashboard },
  { href: '/manage', label: 'Manage', icon: FolderOpen },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  /** On mobile: whether the drawer is open */
  isOpen?: boolean;
  /** On mobile: called when a nav item is clicked or close is requested */
  onClose?: () => void;
}

export function Sidebar({ isOpen = true, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { session } = useAuth();
  const { isAdmin } = useIsAdmin();
  const email = session?.user?.email ?? '';

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const handleNavClick = () => {
    onClose?.();
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        aria-hidden
        className={`fixed inset-0 z-40 transition-colors md:hidden ${
          isOpen ? 'bg-black/50' : 'pointer-events-none bg-transparent'
        }`}
        onClick={onClose}
      />

      <aside
        className={
          'border-border bg-background-secondary fixed left-0 top-0 z-50 flex h-screen w-64 flex-col overflow-y-auto border-r transition-transform duration-200 ease-out ' +
          'md:translate-x-0 ' +
          (isOpen ? 'translate-x-0' : '-translate-x-full')
        }>
        <div className="flex items-center justify-between p-6">
          <h1 className="text-xl font-bold text-white">
            Scoped<span className="text-primary">In</span>
          </h1>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="text-text-secondary rounded-lg p-1 transition hover:text-white md:hidden">
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="flex-1 px-3">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleNavClick}
                className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-text-secondary hover:bg-background-tertiary hover:text-white'
                }`}>
                <item.icon size={20} />
                {item.label}
              </Link>
            );
          })}
          {isAdmin && (
            <Link
              href="/admin"
              onClick={handleNavClick}
              className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                pathname === '/admin'
                  ? 'bg-primary/10 text-primary'
                  : 'text-text-muted hover:bg-background-tertiary hover:text-text-secondary'
              }`}>
              <Shield size={20} />
              Admin
            </Link>
          )}
        </nav>

        <div className="border-border border-t p-4">
          <p className="text-text-muted mb-3 truncate text-xs">{email}</p>
          <Link
            href="/feedback"
            onClick={handleNavClick}
            className="text-text-secondary mb-2 flex items-center gap-2 text-sm transition hover:text-white">
            <MessageSquare size={16} />
            Feedback form
          </Link>
          <a
            href={getSupportMailtoUrl({ subject: 'Feedback' })}
            target="_blank"
            rel="noreferrer"
            className="text-text-secondary mb-3 flex items-center gap-2 text-sm transition hover:text-white">
            <Mail size={16} />
            Email us
          </a>
          <button
            onClick={() => {
              void handleSignOut();
              onClose?.();
            }}
            className="text-text-secondary flex items-center gap-2 text-sm transition hover:text-danger">
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
