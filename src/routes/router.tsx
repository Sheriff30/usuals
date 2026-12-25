import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';

import { AuthGuard, AuthLayout, ErrorBoundary } from '@layouts';

import { appBlockRoutes, bareBlockRoutes, BlockErrorElement } from '../blocks';
import { FULL_ROUTES_PATH } from './routes';
import { NotFound } from './RoutePlaceholders';

const LoginPage = lazy(() => import('@pages/auth/LoginPage'));
const LandingPage = lazy(() => import('@pages/landing/LandingPage'));
const ResetPasswordPage = lazy(() => import('@pages/auth/ResetPasswordPage'));
const SignUpPage = lazy(() => import('@pages/auth/SignUpPage'));
const ForgotPasswordPage = lazy(() => import('@pages/auth/ForgotPasswordPage'));

// A block's error page (kit:add system-pages) replaces the kit's when one is added; it loads only when a route fails.
const RouteError = BlockErrorElement ?? ErrorBoundary;

export const router = createBrowserRouter([
  {
    path: FULL_ROUTES_PATH.HOME.INDEX,
    element: (
      <Suspense>
        <LandingPage />
      </Suspense>
    ),
  },

  // Outside the sign-in layout, which would send the session in the email's link straight on to the app.
  {
    path: FULL_ROUTES_PATH.AUTH.RESET_PASSWORD,
    element: (
      <Suspense>
        <ResetPasswordPage />
      </Suspense>
    ),
  },

  // Sign in and password reset; a signed-in visitor is sent on to ?next= or the dashboard
  {
    path: FULL_ROUTES_PATH.AUTH.INDEX,
    element: <AuthLayout />,
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
    children: [
      {
        path: FULL_ROUTES_PATH.AUTH.LOGIN,
        element: (
          <Suspense>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: FULL_ROUTES_PATH.AUTH.SIGN_UP,
        element: (
          <Suspense>
            <SignUpPage />
          </Suspense>
        ),
      },
      {
        path: FULL_ROUTES_PATH.AUTH.FORGOT_PASSWORD,
        element: (
          <Suspense>
            <ForgotPasswordPage />
          </Suspense>
        ),
      },
    ],
  },

  // A visit without an account. Its page never loads Supabase.
  {
    path: `${FULL_ROUTES_PATH.GUEST.INDEX}/:clubId?/:conversationId?`,
    lazy: async () => ({ Component: (await import('@pages/guest/GuestPage')).default }),
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
  },

  // Members only. The chat is its own shell, so these pages don't use the kit's AppLayout.
  {
    element: <AuthGuard />,
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
    children: [
      {
        path: `${FULL_ROUTES_PATH.HOME.DASHBOARD}/:clubId?/:conversationId?`,
        lazy: async () => ({ Component: (await import('@pages/clubs/ClubsPage')).default }),
      },
      {
        path: `${FULL_ROUTES_PATH.JOIN.INDEX}/:code`,
        lazy: async () => ({ Component: (await import('@pages/join/JoinPage')).default }),
      },
      ...appBlockRoutes,
    ],
  },

  // Blocks' pages without the app shell; a block's 404 comes before the one below, so it wins. The pathless parent
  // gives them the error page (e.g. when their chunk fails to load).
  {
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
    children: bareBlockRoutes,
  },

  // Catch-all 404
  {
    path: '*',
    element: <NotFound />,
  },
]);
