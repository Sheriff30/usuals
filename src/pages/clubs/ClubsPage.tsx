import { ChatSourceProvider } from '@contexts';
import { useAuth } from '@hooks/shared';

import { ChatWorkspace } from '@views/chat';

import { memberSource } from '@api/handlers/memberSource';
import { FULL_ROUTES_PATH } from '@routes';

/** A signed-in member's clubs. */
function ClubsPage() {
  const { signOut } = useAuth();

  return (
    <ChatSourceProvider source={memberSource}>
      <ChatWorkspace basePath={FULL_ROUTES_PATH.HOME.DASHBOARD} onSignOut={signOut} />
    </ChatSourceProvider>
  );
}

export default ClubsPage;
