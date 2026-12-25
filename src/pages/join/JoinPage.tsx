import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { useQuery } from '@tanstack/react-query';

import { Button, Spinner } from '@components/ui';

import { Toaster } from '@components/shared';
import { Conditional } from '@components/utils';

import { ClubCrest } from '@views/chat/club-crest';

import { KitLink } from '@contexts';
import { useAppTranslation, useToast } from '@hooks/shared';

import { chatKeys } from '@api/handlers/chatEvents';
import { memberSource } from '@api/handlers/memberSource';
import { queryClient } from '@api/config/QueryClient';
import { FULL_ROUTES_PATH } from '@routes';

/** Where an invite link leads: the club behind it, and one button. The guard has signed the visitor in first. */
function JoinPage() {
  const navigate = useNavigate();
  const { code = '' } = useParams();
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();
  const {
    data: club,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['chat/invite', code],
    queryFn: () => memberSource.clubs?.getInvitedClub(code) ?? null,
  });

  const [isJoining, setIsJoining] = useState(false);

  const handleJoin = async () => {
    setIsJoining(true);
    try {
      const id = await memberSource.clubs?.joinClub(code);
      queryClient.removeQueries({ queryKey: [chatKeys.workspace] });
      await navigate(`${FULL_ROUTES_PATH.HOME.DASHBOARD}/${id}`, { replace: true });
    } catch {
      toast({ title: t('actionFailed'), tone: 'danger' });
      setIsJoining(false);
    }
  };

  return (
    <main
      data-club={club?.colorPair ?? 'neutral'}
      className="bg-canvas text-fg flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center"
    >
      <Toaster />
      <Conditional.If condition={isPending}>
        <Spinner size="lg" />
      </Conditional.If>
      <Conditional.If condition={!!club}>
        <ClubCrest crest={club?.crest ?? 'run'} className="bg-club text-club-accent size-20 rounded-lg [&_svg]:size-9" />
        <p className="type-sm text-fg-muted">{t('join.invited')}</p>
        <h1 className="type-display-lg">
          <bdi>{club?.name}</bdi>
        </h1>
        <p className="type-base text-fg-muted max-w-sm">{club?.description}</p>
        <p className="type-sm text-meta">{t('club.members', { count: club?.memberCount ?? 0 })}</p>
        <Button tone="accent" size="lg" loading={isJoining} onClick={handleJoin}>
          {t(club?.isMember ? 'join.open' : 'join.action')}
        </Button>
      </Conditional.If>
      <Conditional.If condition={!isPending && !club}>
        <h1 className="type-display-lg">{t(isError ? 'join.failed' : 'join.invalid')}</h1>
        <p className="type-base text-fg-muted max-w-sm">{t(isError ? 'join.failedHint' : 'join.invalidHint')}</p>
        <KitLink href={FULL_ROUTES_PATH.HOME.DASHBOARD} className="focus-ring type-sm-strong rounded-sm underline underline-offset-4">
          {t('join.back')}
        </KitLink>
      </Conditional.If>
    </main>
  );
}

export default JoinPage;
