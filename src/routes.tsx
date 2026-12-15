/* Route table — every module is lazy-loaded and wrapped in its permission gate. */
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ModuleGate } from '@/components/layout/ModuleGate';
import { LoginPage } from '@/pages/login/LoginPage';
import { auth } from '@/store/auth';
import { href } from '@/config/nav';
import type { ModuleKey } from '@/types/models';

const page = (load: () => Promise<{ default: ComponentType }>) => lazy(load);

const PAGES: Record<ModuleKey, LazyExoticComponent<ComponentType>> = {
  dashboard: page(() => import('@/pages/dashboard/DashboardPage')),
  programs: page(() => import('@/pages/programs/ProgramsPage')),
  beneficiaries: page(() => import('@/pages/beneficiaries/BeneficiariesPage')),
  schools: page(() => import('@/pages/schools/SchoolsPage')),
  activities: page(() => import('@/pages/activities/ActivitiesPage')),
  reflections: page(() => import('@/pages/reflections/ReflectionsPage')),
  donors: page(() => import('@/pages/donors/DonorsPage')),
  reports: page(() => import('@/pages/reports/ReportsPage')),
  users: page(() => import('@/pages/users/UsersPage')),
  roles: page(() => import('@/pages/roles/RolesPage')),
  audit: page(() => import('@/pages/audit/AuditPage')),
  settings: page(() => import('@/pages/settings/SettingsPage')),
};

function Home() {
  const first = auth.user() ? auth.firstAllowedPage() : null;
  return <Navigate to={first ? href(first) : '/login'} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AppLayout />}>
        {(Object.keys(PAGES) as ModuleKey[]).map((key) => {
          const Page = PAGES[key];
          return (
            <Route key={key} path={`/${key}`} element={
              <ModuleGate module={key}>
                <Suspense fallback={<div className="muted" style={{ padding: 24 }}>Loading…</div>}>
                  <Page />
                </Suspense>
              </ModuleGate>
            } />
          );
        })}
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
