'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  FolderOpen,
  Tag,
  FileText,
  CalendarDays,
  Shell,
  MessageSquare,
} from 'lucide-react';

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
};

const NAV: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/admin/projects', label: 'Projects', icon: FolderOpen },
  { href: '/admin/tags', label: 'Tags', icon: Tag },
  { href: '/admin/templates', label: 'Templates', icon: FileText },
  { href: '/admin/daily_logs', label: 'Daily Logs', icon: CalendarDays },
  { href: '/admin/contact_submissions', label: 'Submissions', icon: MessageSquare },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-56 shrink-0 flex-col border-r border-[--color-border] bg-[--color-background]">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2 border-b border-[--color-border] px-4">
        <Shell className="size-5 text-[--color-primary]" />
        <span className="text-sm font-semibold text-[--color-text]">ScopedIn Admin</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={[
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-[--color-primary]/15 text-[--color-primary]'
                  : 'text-[--color-text-muted] hover:bg-[--color-background-secondary] hover:text-[--color-text]',
              ].join(' ')}>
              <Icon className="size-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Back to app */}
      <div className="border-t border-[--color-border] p-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[--color-text-muted] hover:text-[--color-text]">
          ← Back to app
        </Link>
      </div>
    </aside>
  );
}
