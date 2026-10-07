/**
 * Entry point. Sets up: translations, server-data cache (React Query),
 * admin login state, and the page routes (React Router).
 */
import './index.css';
import './lib/i18n';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { Layout } from '@/components/Layout';
import { PageLoading } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { DashboardPage } from '@/pages/DashboardPage';
import { DriverDetailPage } from '@/pages/DriverDetailPage';
import { DriversPage } from '@/pages/DriversPage';
import { FaresPage } from '@/pages/FaresPage';
import { InsightsPage } from '@/pages/InsightsPage';
import { LoginPage } from '@/pages/LoginPage';
import { PeoplePage } from '@/pages/PeoplePage';
import { PersonPage } from '@/pages/PersonPage';
import { RidesPage } from '@/pages/RidesPage';
import { SosPage } from '@/pages/SosPage';
import { SupportPage } from '@/pages/SupportPage';

// The map library is big (~1 MB): only download it when the map page is opened.
const LiveMapPage = lazy(() => import('@/pages/LiveMapPage').then((m) => ({ default: m.LiveMapPage })));
const RideDetailPage = lazy(() => import('@/pages/RideDetailPage').then((m) => ({ default: m.RideDetailPage })));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: true } },
});

/** Only logged-in admins see the pages inside; everyone else goes to /login. */
function RequireAdmin() {
  const { status } = useAuth();
  if (status === 'loading') return <PageLoading />;
  if (status === 'signedOut') return <Navigate to="/login" replace />;
  return <Layout />;
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <RequireAdmin />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'drivers', element: <DriversPage /> },
      { path: 'drivers/:userId', element: <DriverDetailPage /> },
      { path: 'rides', element: <RidesPage /> },
      {
        path: 'rides/:rideId',
        element: (
          <Suspense fallback={<PageLoading />}>
            <RideDetailPage />
          </Suspense>
        ),
      },
      { path: 'people', element: <PeoplePage /> },
      { path: 'people/:userId', element: <PersonPage /> },
      { path: 'fares', element: <FaresPage /> },
      { path: 'insights', element: <InsightsPage /> },
      { path: 'sos', element: <SosPage /> },
      { path: 'support', element: <SupportPage /> },
      {
        path: 'map',
        element: (
          <Suspense fallback={<PageLoading />}>
            <LiveMapPage />
          </Suspense>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
