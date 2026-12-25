import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { QueryClientProvider } from '@tanstack/react-query';

import { ChatWorkspace } from '@views/chat';

import { ChatSourceProvider, KitLink } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { createQueryClient } from '@api/config/QueryClient';
import { createGuestSource } from '@api/handlers/guestSource';
import { FULL_ROUTES_PATH } from '@routes';

function GuestBanner() {
  const { t } = useAppTranslation('chat');

  return (
    <aside
      aria-label={t('guest.label')}
      className="bg-shell text-shell-text ring-on-shell type-sm flex shrink-0 items-center justify-between gap-4 px-4 py-2"
    >
      <p>{t('guest.text')}</p>
      <KitLink
        href={FULL_ROUTES_PATH.AUTH.SIGN_UP}
        className="focus-ring type-sm-strong text-shell bg-canvas flex h-9 shrink-0 items-center rounded-md px-3.5"
      >
        {t('guest.signUp')}
      </KitLink>
    </aside>
  );
}

/** A visit without an account. Its data and its cache live and end with this page, apart from a member's. */
function GuestPage() {
  const navigate = useNavigate();
  const { clubId } = useParams();

  const [source] = useState(() => createGuestSource());
  const [queryClient] = useState(() => createQueryClient());

  useEffect(() => {
    if (clubId) return;
    let current = true;
    source
      .getStart()
      .then((start) => {
        if (current) void navigate(`${FULL_ROUTES_PATH.GUEST.INDEX}/${start.clubId}/${start.conversationId}`, { replace: true });
      })
      // The workspace loads the same file and shows the error, with a way to try again.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [clubId, navigate, source]);

  return (
    <QueryClientProvider client={queryClient}>
      <ChatSourceProvider source={source}>
        <ChatWorkspace basePath={FULL_ROUTES_PATH.GUEST.INDEX} banner={<GuestBanner />} />
      </ChatSourceProvider>
    </QueryClientProvider>
  );
}

export default GuestPage;
