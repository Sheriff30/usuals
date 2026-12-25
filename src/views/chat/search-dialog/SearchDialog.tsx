import { type FC, type KeyboardEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import * as Dialog from '@radix-ui/react-dialog';

import { Conditional } from '@components/utils';

import { useSearchQuery } from '@hooks/queries';
import { DATE_FORMATS, TIME_FORMATS, useAppTranslation, useDate, useDebounce } from '@hooks/shared';

import { cn } from '@utils';

import { Hash, Lock, Search } from 'lucide-react';

import type { ClubForReadDto, WorkspaceForReadDto } from '@app-types';

import { findConversation } from '../conversation';
import { highlight, plainText } from '../messageText';
import { UserAvatar } from '../user-avatar';

type SearchDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: WorkspaceForReadDto;
  club: ClubForReadDto;
  basePath: string;
};

const DEBOUNCE_MS = 200;
const MAX_PLACES = 5;
const ROW =
  'focus-visible:bg-surface-sunken hover:bg-hover flex w-full cursor-pointer gap-3 rounded-md px-3 py-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Finds a conversation by name, or a message by its words, in everything this person can see in the club. */
const SearchPanel: FC<Omit<SearchDialogProps, 'open'>> = ({ onOpenChange, workspace, club, basePath }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { toDate } = useDate();

  const panel = useRef<HTMLDivElement>(null);

  const [terms, setTerms] = useState('');
  const wanted = useDebounce(terms.trim(), DEBOUNCE_MS);
  const { data: results = [], isFetching, isError } = useSearchQuery(club.id, wanted);

  const filter = terms.trim().toLowerCase();
  const places = [...club.channels.filter((channel) => channel.isMember), ...club.directMessages]
    .flatMap((item) => findConversation(workspace, club, item.id) ?? [])
    .filter((item) => item.name.toLowerCase().includes(filter))
    .slice(0, MAX_PLACES);
  const messages = wanted.length > 1 ? results : [];
  const isEmpty = wanted.length > 1 && !isFetching && !isError && messages.length === 0 && places.length === 0;

  const goTo = (path: string) => {
    onOpenChange(false);
    void navigate(`${basePath}/${club.id}/${path}`);
  };

  // The arrows move through the results from the field and back.
  const handleKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const items = [...(panel.current?.querySelectorAll<HTMLElement>('input, [data-result]') ?? [])];
    items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length]?.focus();
  };

  return (
    <div ref={panel} onKeyDown={handleKeyDown} className="flex min-h-0 flex-col">
      <label className="border-border flex items-center gap-3 border-b px-4">
        <Search aria-hidden="true" className="text-fg-muted size-5 shrink-0" strokeWidth={1.75} />
        <span className="sr-only">{t('search.label', { club: club.name })}</span>
        <input
          autoFocus
          type="search"
          dir="auto"
          value={terms}
          placeholder={t('list.search', { club: club.name })}
          onChange={(event) => setTerms(event.target.value)}
          className="type-base text-fg placeholder:text-meta h-14 min-w-0 grow bg-transparent text-left outline-none rtl:text-right [&::-webkit-search-cancel-button]:hidden"
        />
      </label>

      <div className="flex min-h-40 flex-col gap-3 overflow-y-auto p-2">
        <Conditional.If condition={places.length > 0}>
          <section>
            <h3 className="type-display-xs text-meta px-3 py-2">{t('search.places')}</h3>
            <ul>
              {places.map((place) => (
                <li key={place.id}>
                  <button type="button" data-result onClick={() => goTo(place.id)} className={cn(ROW, 'type-sm-strong items-center')}>
                    <Conditional>
                      <Conditional.If condition={!!place.person}>
                        <UserAvatar person={place.person} size="xs" />
                      </Conditional.If>
                      <Conditional.If condition={place.isPrivate}>
                        <Lock aria-hidden="true" className="text-fg-muted size-4.5" strokeWidth={1.75} />
                      </Conditional.If>
                      <Conditional.Else>
                        <Hash aria-hidden="true" className="text-fg-muted size-4.5" strokeWidth={1.75} />
                      </Conditional.Else>
                    </Conditional>
                    <bdi>{place.name}</bdi>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </Conditional.If>

        <Conditional.If condition={messages.length > 0}>
          <section>
            <h3 className="type-display-xs text-meta px-3 py-2">{t('search.messages')}</h3>
            <ul>
              {messages.map((message) => {
                const place = findConversation(workspace, club, message.conversationId);
                const author = workspace.people[message.authorId ?? ''];
                const text = plainText(message.body, workspace, {
                  person: t('messages.formerMember'),
                  channel: t('messages.privateChannel'),
                });
                const query = new URLSearchParams({ message: message.id });
                if (message.parentId) query.set('thread', message.parentId);
                return (
                  <li key={message.id}>
                    <button type="button" data-result onClick={() => goTo(`${message.conversationId}?${query}`)} className={ROW}>
                      <UserAvatar person={author} size="sm" />
                      <span className="flex min-w-0 grow flex-col gap-1">
                        <span className="type-xs text-fg-muted flex gap-2">
                          <bdi className="text-fg font-semibold">{author?.displayName ?? t('messages.formerMember')}</bdi>
                          <bdi className="truncate">{place?.title}</bdi>
                          <span className="ms-auto shrink-0">
                            {toDate(message.createdAt, DATE_FORMATS.DAY_OF_MONTH)} {toDate(message.createdAt, DATE_FORMATS.SHORT_MONTH)}{' '}
                            <bdi>{toDate(message.createdAt, TIME_FORMATS.HOUR_MINUTES_24)}</bdi>
                          </span>
                        </span>
                        <span dir="auto" className="type-sm text-fg line-clamp-2 text-left rtl:text-right">
                          {highlight(text, wanted).map(({ text: part, isMatch }, index) => (
                            <span key={index} className={cn(isMatch && 'text-accent font-bold underline decoration-2 underline-offset-2')}>
                              {part}
                            </span>
                          ))}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </Conditional.If>

        <div role="status" className="type-sm text-fg-muted flex flex-col items-center gap-1 text-center">
          <Conditional.If condition={isEmpty}>
            <p className="type-sm-strong text-fg pt-8 leading-5">{t('search.none', { terms: wanted })}</p>
            <p className="pb-8">{t('search.noneHint')}</p>
          </Conditional.If>
          <Conditional.If condition={isError}>
            <p className="py-8">{t('search.failed')}</p>
          </Conditional.If>
        </div>
      </div>
    </div>
  );
};

const SearchDialog: FC<SearchDialogProps> = ({ open, onOpenChange, ...props }) => {
  const { t } = useAppTranslation('chat');

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay data-club={props.club.colorPair} className="bg-overlay fixed inset-0 z-40" />
        <Dialog.Content
          data-club={props.club.colorPair}
          aria-describedby={undefined}
          className="bg-canvas border-border elevation-lg max-tablet:inset-0 tablet:start-1/2 tablet:top-24 tablet:w-full tablet:max-w-2xl tablet:max-h-[70dvh] tablet:-translate-x-1/2 tablet:rounded-lg tablet:border tablet:rtl:translate-x-1/2 fixed z-50 flex flex-col outline-none"
        >
          <Dialog.Title className="sr-only">{t('search.label', { club: props.club.name })}</Dialog.Title>
          <SearchPanel onOpenChange={onOpenChange} {...props} />
          <Dialog.Close className="type-sm-strong text-fg-muted focus-ring tablet:hidden border-border min-h-12 border-t">
            {t('list.close')}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default SearchDialog;
