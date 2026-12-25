import type { FC, ReactNode } from 'react';

import { LanguageSwitcher } from '@components/shared';

import { KitLink } from '@contexts';
import { useAppTranslation, useAuth } from '@hooks/shared';

import { cn } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { ArrowRight, CalendarCheck, Check, Lock, MessagesSquare, Users } from 'lucide-react';
import { RunCrest, UsualsMark } from '@assets/icons';

const FEATURES = [
  { key: 'meetup', Icon: CalendarCheck, club: 'towpath' },
  { key: 'threads', Icon: MessagesSquare, club: 'slate' },
  { key: 'presence', Icon: Users, club: 'oxblood' },
  { key: 'private', Icon: Lock, club: 'petrol' },
] as const;

const CTA = 'focus-ring type-base-strong inline-flex min-h-13 items-center justify-center gap-2 rounded-md px-6';

const Bubble: FC<{ initial: string; tone: string; name: string; time: string; children: ReactNode }> = ({
  initial,
  tone,
  name,
  time,
  children,
}) => (
  <div className="flex gap-3">
    <span className={cn('rounded-tile type-base-strong flex size-10 shrink-0 items-center justify-center', tone)}>{initial}</span>
    <span className="flex flex-col gap-1">
      <span className="flex items-baseline gap-2">
        <span className="type-base-strong">{name}</span>
        <span dir="ltr" className="type-display-xs text-meta">
          {time}
        </span>
      </span>
      <span className="type-base">{children}</span>
    </span>
  </div>
);

/** A quiet still of the product, drawn rather than photographed so it costs nothing to load. */
const Preview: FC = () => {
  const { t } = useAppTranslation('landing');

  return (
    <div
      data-club="towpath"
      aria-hidden="true"
      className="elevation-lg bg-canvas text-fg border-border flex w-full max-w-xl flex-col overflow-hidden rounded-lg border"
    >
      <div className="bg-club text-on-club flex items-center gap-3 px-5 py-4">
        <span className="bg-club-accent text-club rounded-tile flex size-10 items-center justify-center">
          <RunCrest className="size-5" />
        </span>
        <span className="type-display-md">{t('preview.club')}</span>
      </div>
      <div className="bg-surface-sunken flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3">
        <span className="bg-club text-on-club type-display-sm rounded-sm px-2 py-1.5">{t('preview.day')}</span>
        <bdi className="type-display-sm">19:00</bdi>
        <span className="type-sm-strong grow leading-5">{t('preview.title')}</span>
        <span className="bg-club text-on-club type-sm-strong inline-flex h-9 items-center gap-1.5 rounded-md px-3.5">
          <Check className="size-4.5" strokeWidth={2.25} />
          {t('preview.going')}
        </span>
      </div>
      <div className="flex flex-col gap-5 px-5 py-6">
        <Bubble initial="T" tone="bg-club-accent text-on-club-accent" name="Tomasz" time="17:05">
          {t('preview.first')}
        </Bubble>
        <Bubble initial="B" tone="bg-club text-on-club" name="Becky" time="17:07">
          {t('preview.second')}
        </Bubble>
      </div>
    </div>
  );
};

function LandingPage() {
  const { t } = useAppTranslation('landing');
  const { isAuthed } = useAuth();

  const primary = isAuthed ? FULL_ROUTES_PATH.HOME.DASHBOARD : FULL_ROUTES_PATH.AUTH.SIGN_UP;

  return (
    <div data-club="neutral" className="bg-canvas text-fg min-h-dvh">
      <header className="bg-shell text-shell-text ring-on-shell">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-4">
          <span className="font-display me-auto flex items-end gap-1.5 text-2xl leading-none font-bold">
            <UsualsMark className="size-7" />
            usuals
          </span>
          <span className="[&_button]:text-shell-text">
            <LanguageSwitcher />
          </span>
          <KitLink
            href={isAuthed ? FULL_ROUTES_PATH.HOME.DASHBOARD : FULL_ROUTES_PATH.AUTH.LOGIN}
            className="focus-ring type-sm-strong flex min-h-11 items-center rounded-md px-2"
          >
            {t(isAuthed ? 'open' : 'signIn')}
          </KitLink>
        </div>
      </header>

      <main>
        <section className="bg-shell text-shell-text ring-on-shell">
          <div className="desktop:grid-cols-2 desktop:py-24 mx-auto grid max-w-7xl items-center gap-12 px-5 pt-10 pb-16">
            <div className="flex flex-col items-start gap-6">
              <h1 className="type-hero text-balance">{t('title')}</h1>
              <p className="text-shell-muted max-w-lg text-xl leading-relaxed">{t('subtitle')}</p>
              <div className="flex flex-wrap gap-3">
                <KitLink href={FULL_ROUTES_PATH.GUEST.INDEX} className={cn(CTA, 'bg-canvas text-shell')}>
                  {t('guest')}
                  <ArrowRight aria-hidden="true" className="size-5 rtl:-scale-x-100" strokeWidth={2} />
                </KitLink>
                <KitLink href={primary} className={cn(CTA, 'border-shell-muted border')}>
                  {t(isAuthed ? 'open' : 'signUp')}
                </KitLink>
              </div>
              <p className="type-sm text-shell-muted">{t('guestHint')}</p>
            </div>
            <Preview />
          </div>
        </section>

        <section aria-labelledby="features-title" className="desktop:py-24 mx-auto flex max-w-7xl flex-col gap-10 px-5 py-16">
          <h2 id="features-title" className="type-display-lg max-w-xl text-balance">
            {t('featuresTitle')}
          </h2>
          <ul className="tablet:grid-cols-2 grid gap-5">
            {FEATURES.map(({ key, Icon, club }) => (
              <li key={key} data-club={club} className="bg-surface-sunken text-fg flex flex-col gap-4 rounded-lg p-6">
                <span className="bg-club text-club-accent flex size-12 items-center justify-center rounded-lg">
                  <Icon aria-hidden="true" className="size-6" strokeWidth={2} />
                </span>
                <h3 className="type-display-md">{t(`features.${key}.title`)}</h3>
                <p className="type-base text-fg-muted">{t(`features.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-surface-sunken">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 py-16">
            <h2 className="type-display-lg text-balance">{t('closingTitle')}</h2>
            <KitLink href={primary} className={cn(CTA, 'bg-accent text-accent-fg')}>
              {t(isAuthed ? 'open' : 'start')}
            </KitLink>
          </div>
        </section>
      </main>

      <footer className="type-sm text-fg-muted mx-auto max-w-7xl px-5 py-8">{t('footer')}</footer>
    </div>
  );
}

export default LandingPage;
