'use client';

import 'shadcn-admin-kit/styles';
import { Resource } from 'ra-core';
import { Admin, ListGuesser } from 'shadcn-admin-kit';
import { adminAuthProvider } from './adminAuthProvider';
import { adminDataProvider } from './adminDataProvider';
import { AdminDashboard } from './AdminDashboard';
import { UserProfilesList } from './UserProfilesList';
import { AdminLoginPage } from './AdminLoginPage';
import { ScopedInAdminLayout } from './ScopedInAdminLayout';

export function AdminApp() {
  return (
    <Admin
      dataProvider={adminDataProvider}
      authProvider={adminAuthProvider}
      dashboard={AdminDashboard}
      title="ScopedIn Admin"
      layout={ScopedInAdminLayout}
      loginPage={AdminLoginPage}
      requireAuth={false}>
      <Resource name="user_profiles" list={UserProfilesList} />
      <Resource name="tasks" list={ListGuesser} />
      <Resource name="projects" list={ListGuesser} />
      <Resource name="tags" list={ListGuesser} />
      <Resource name="templates" list={ListGuesser} />
      <Resource name="daily_logs" list={ListGuesser} />
    </Admin>
  );
}
