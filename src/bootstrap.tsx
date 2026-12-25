import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/react';

import { queryClient } from '@api/config';
import { authApi } from '@api/handlers/auth';
import { ROUTER } from '@routes';
import { ReactRouterKitProvider } from '@routes/routerAdapter';
import { AppDirectionProvider, AuthProvider, MotionProvider, notifyUnauthorized, readSession, ThemeProvider } from '@contexts';
import { Tooltip } from '@components/ui';

import './i18n';
import './index.css';

/** When a session ends, nothing the last user loaded may show to the next one. */
const clearUserData = () => {
  void queryClient.cancelQueries();
  queryClient.clear();
};

let isWatching = false;

/** Supabase holds the real session: when it ends (expired, or signed out in another tab), this app's ends with it. */
const watchSession = () => {
  if (isWatching) return;
  isWatching = true;
  void authApi.onSessionEnded(() => notifyUnauthorized());
};

export function renderApp(container: HTMLElement) {
  // A signed-out visitor or a guest never loads Supabase.
  if (readSession()) watchSession();

  createRoot(container).render(
    <StrictMode>
      <ThemeProvider defaultTheme="light">
        <QueryClientProvider client={queryClient}>
          <AppDirectionProvider>
            <MotionProvider>
              <NuqsAdapter>
                <Tooltip.Provider delayDuration={300}>
                  <AuthProvider onSignOut={clearUserData} signInWith={watchSession} signOutWith={authApi.signOut}>
                    <ReactRouterKitProvider>
                      <RouterProvider router={ROUTER} />
                    </ReactRouterKitProvider>
                  </AuthProvider>
                </Tooltip.Provider>
              </NuqsAdapter>
            </MotionProvider>
          </AppDirectionProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </StrictMode>,
  );
}
