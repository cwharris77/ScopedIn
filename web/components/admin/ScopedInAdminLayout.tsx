'use client';

import type { ErrorInfo } from 'react';
import { createElement, Suspense, useState } from 'react';
import type { CoreLayoutProps } from 'ra-core';
import {
  useCanAccess,
  useCreatePath,
  useGetResourceLabel,
  useHasDashboard,
  useResourceDefinitions,
  useTranslate,
} from 'ra-core';
import { Link, useMatch } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';
import { House, List, Shell } from 'lucide-react';
import {
  SidebarProvider,
  SidebarTrigger,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  Skeleton,
  UserMenu,
  ThemeModeToggle,
  Notification,
  RefreshButton,
  LocalesMenuButton,
  Error,
  Loading,
  useSidebar,
} from 'shadcn-admin-kit';

function ScopedInAppSidebar() {
  const hasDashboard = useHasDashboard();
  const resources = useResourceDefinitions();
  const { openMobile, setOpenMobile } = useSidebar();
  const handleClick = () => {
    if (openMobile) setOpenMobile(false);
  };

  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="data-[slot=sidebar-menu-button]:!p-1.5">
              <Link to="/">
                <Shell className="!size-5" />
                <span className="text-base font-semibold">ScopedIn</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {hasDashboard ? <DashboardMenuItem onClick={handleClick} /> : null}
              {Object.keys(resources)
                .filter((n) => resources[n].hasList)
                .map((n) => (
                  <ResourceMenuItem key={n} name={n} onClick={handleClick} />
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter />
    </Sidebar>
  );
}

function DashboardMenuItem({ onClick }: { onClick?: () => void }) {
  const translate = useTranslate();
  const label = translate('ra.page.dashboard', { _: 'Dashboard' });
  const match = useMatch({ path: '/', end: true });
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={!!match}>
        <Link to="/" onClick={onClick}>
          <House />
          {label}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function ResourceMenuItem({ name, onClick }: { name: string; onClick?: () => void }) {
  const { canAccess, isPending } = useCanAccess({ resource: name, action: 'list' });
  const resources = useResourceDefinitions();
  const getResourceLabel = useGetResourceLabel();
  const createPath = useCreatePath();
  const to = createPath({ resource: name, type: 'list' });
  const match = useMatch({ path: to, end: false });

  if (isPending) return <Skeleton className="h-8 w-full" />;
  if (!resources?.[name] || !canAccess) return null;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={!!match}>
        <Link to={to} state={{ _scrollToTop: true }} onClick={onClick}>
          {resources[name].icon ? createElement(resources[name].icon) : <List />}
          {getResourceLabel(name, 2)}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function ScopedInAdminLayout(props: CoreLayoutProps) {
  const [errorInfo, setErrorInfo] = useState<ErrorInfo | undefined>(undefined);
  const handleError = (_: Error, info: ErrorInfo) => {
    setErrorInfo(info);
  };

  return (
    <SidebarProvider>
      <ScopedInAppSidebar />
      <main
        className={
          'ml-auto flex h-svh w-full max-w-full flex-col px-4 sm:transition-[width] sm:duration-200 sm:ease-linear peer-data-[state=collapsed]:w-[calc(100%-var(--sidebar-width-icon)-1rem)] peer-data-[state=expanded]:w-[calc(100%-var(--sidebar-width))] group-data-[scroll-locked=1]/body:h-full has-[main.fixed-main]:group-data-[scroll-locked=1]/body:h-svh'
        }>
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 md:h-12">
          <SidebarTrigger className="scale-125 sm:scale-100" />
          <div className="flex flex-1 items-center" id="breadcrumb" />
          <LocalesMenuButton />
          <ThemeModeToggle />
          <RefreshButton />
          <UserMenu />
        </header>
        <ErrorBoundary
          onError={handleError}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <Error error={error} errorInfo={errorInfo} resetErrorBoundary={resetErrorBoundary} />
          )}>
          <Suspense fallback={<Loading />}>
            <div className="flex flex-1 flex-col px-4">{props.children}</div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Notification />
    </SidebarProvider>
  );
}
