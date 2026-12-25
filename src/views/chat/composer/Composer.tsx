import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type FC,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import { Conditional } from '@components/utils';

import { useChatSource } from '@contexts';
import { useAppTranslation, useToast } from '@hooks/shared';

import { cn } from '@utils';
import type { PreparedPhoto } from '@api/handlers/chatSource';

import { ArrowRight, Paperclip, Smile, X } from 'lucide-react';

import type { ClubForReadDto, PhotoDto, WorkspaceForReadDto } from '@app-types';

import type { Conversation } from '../conversation';
import { EmojiPicker } from '../emoji-picker';
import { MentionList } from '../mention-list';
import { type Mention, openMention, suggestMentions, toTokens } from '../mentions';
import { MAX_PHOTO_MB, PHOTO_TYPES, preparePhoto } from '../preparePhoto';

type ComposerProps = Omit<ComponentProps<'form'>, 'children' | 'onSubmit'> & {
  workspace: WorkspaceForReadDto;
  club: ClubForReadDto;
  conversation: Conversation;
  /** Where it sends: "Message #thursday-run". */
  label: string;
  onSend: (body: string, photos: PhotoDto[]) => void;
  onTyping: () => void;
};

type Draft = { id: string; prepared: PreparedPhoto; previewUrl: string; alt: string };

const MAX_LENGTH = 4000;
const MAX_PHOTOS = 4;
/** Often enough to keep "typing…" up, and never on every key. */
const TYPING_EVERY_MS = 2000;
const TOOL = 'text-fg-muted hover:bg-hover focus-ring flex size-9 cursor-pointer items-center justify-center rounded-md max-tablet:size-11';

/** Mount one per conversation (`key`), so a draft never follows someone into another channel. */
const Composer: FC<ComposerProps> = ({ workspace, club, conversation, label, onSend, onTyping, className, ...props }) => {
  const source = useChatSource();
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();

  const listId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);
  const urls = useRef<string[]>([]);

  const [text, setText] = useState('');
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<Mention[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDismissed, setIsDismissed] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  /** How much of the photos is uploaded, from 0 to 1; null when nothing is on its way. */
  const [progress, setProgress] = useState<number | null>(null);

  const mention = isDismissed ? null : openMention(text, cursor);
  const options = mention ? suggestMentions(workspace, club, conversation, mention) : [];
  const isSuggesting = options.length > 0;
  const isUploading = progress !== null;
  const isEmpty = !text.trim() && drafts.length === 0;

  // The previews live in memory until the browser is told otherwise.
  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const insert = (value: string, start: number, end: number) => {
    const next = `${text.slice(0, start)}${value}${text.slice(end)}`;
    setText(next);
    setCursor(start + value.length);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(start + value.length, start + value.length);
    });
  };

  const handlePick = (option: Mention) => {
    if (!mention) return;
    setPicked((current) => [...current, option]);
    setActiveIndex(0);
    insert(`${option.label} `, mention.start, cursor);
  };

  const handleSend = async () => {
    if (isEmpty || isUploading) return;
    const body = toTokens(text.trim(), picked);
    let photos: PhotoDto[] = [];
    if (drafts.length) {
      const shares = drafts.map(() => 0);
      setProgress(0);
      try {
        photos = await Promise.all(
          drafts.map(({ prepared, alt }, index) =>
            source.uploadPhoto(conversation.id, { ...prepared, alt: alt.trim() }, (share) => {
              shares[index] = share;
              setProgress(shares.reduce((sum, item) => sum + item, 0) / shares.length);
            }),
          ),
        );
      } catch {
        toast({ title: t('photo.uploadFailed'), tone: 'danger' });
        setProgress(null);
        return;
      }
      setProgress(null);
    }
    onSend(body, photos);
    setText('');
    setPicked([]);
    setDrafts([]);
    lastTyping.current = 0;
    field.current?.focus();
  };

  const handleSubmit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    void handleSend();
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    setCursor(event.target.selectionStart);
    setActiveIndex(0);
    setIsDismissed(false);
    if (!event.target.value.trim() || Date.now() - lastTyping.current < TYPING_EVERY_MS) return;
    lastTyping.current = Date.now();
    onTyping();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter also picks a suggestion while someone is composing in, say, Japanese.
    if (event.nativeEvent.isComposing) return;
    if (isSuggesting) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) {
        event.preventDefault();
        setActiveIndex((activeIndex + step + options.length) % options.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        handlePick(options[activeIndex]);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsDismissed(true);
        return;
      }
    }
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    void handleSend();
  };

  const addFiles = async (files: File[]) => {
    const room = MAX_PHOTOS - drafts.length;
    if (files.length > room) toast({ title: t('photo.tooMany', { count: MAX_PHOTOS }), tone: 'warning' });
    for (const file of files.slice(0, room)) {
      const prepared = await preparePhoto(file);
      if (typeof prepared === 'string') {
        toast({ title: t(`photo.problem.${prepared}`, { size: MAX_PHOTO_MB }), tone: 'danger' });
        continue;
      }
      const previewUrl = URL.createObjectURL(prepared.blob);
      urls.current.push(previewUrl);
      setDrafts((current) => [...current, { id: crypto.randomUUID(), prepared, previewUrl, alt: '' }]);
    }
    field.current?.focus();
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    void addFiles([...(event.target.files ?? [])]);
    event.target.value = '';
  };
  const handlePaste = (event: ClipboardEvent) => {
    const files = [...event.clipboardData.files].filter((file) => file.type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    void addFiles(files);
  };
  const handleRemove = (id: string) => setDrafts((current) => current.filter((draft) => draft.id !== id));
  const handleAlt = (id: string, alt: string) =>
    setDrafts((current) => current.map((draft) => (draft.id === id ? { ...draft, alt } : draft)));
  const handleSelect = () => setCursor(field.current?.selectionStart ?? 0);
  const handleEmoji = (emoji: string) => insert(emoji, cursor, cursor);
  const handleOpenFiles = () => filePicker.current?.click();

  return (
    <form
      data-slot="composer"
      onSubmit={handleSubmit}
      onPaste={handlePaste}
      className={cn(
        'border-border-strong bg-canvas focus-within:border-accent relative flex shrink-0 flex-col rounded-lg border transition-colors',
        className,
      )}
      {...props}
    >
      <Conditional.If condition={isSuggesting}>
        <MentionList id={listId} options={options} activeIndex={activeIndex} people={workspace.people} onPick={handlePick} />
      </Conditional.If>

      <Conditional.If condition={drafts.length > 0}>
        <ul className="border-border flex gap-3 overflow-x-auto border-b p-3">
          {drafts.map(({ id, previewUrl, alt }) => (
            <li key={id} className="flex w-40 shrink-0 flex-col gap-2">
              <span className="relative">
                <img src={previewUrl} alt="" className="bg-surface-sunken rounded-tile h-24 w-full object-cover" />
                <button
                  type="button"
                  disabled={isUploading}
                  aria-label={t('photo.remove')}
                  onClick={() => handleRemove(id)}
                  className="bg-shell text-shell-text focus-ring absolute end-1 top-1 flex size-7 items-center justify-center rounded-full"
                >
                  <X aria-hidden="true" className="size-4" strokeWidth={2} />
                </button>
              </span>
              <input
                value={alt}
                maxLength={300}
                disabled={isUploading}
                aria-label={t('photo.describe')}
                placeholder={t('photo.describe')}
                onChange={(event) => handleAlt(id, event.target.value)}
                className="border-border-strong focus:border-accent type-xs text-fg placeholder:text-meta h-8 w-full rounded-sm border px-2 outline-none"
              />
            </li>
          ))}
        </ul>
      </Conditional.If>

      <Conditional.If condition={isUploading}>
        <div
          role="progressbar"
          aria-label={t('photo.uploading')}
          aria-valuenow={Math.round((progress ?? 0) * 100)}
          className="bg-card-edge mx-3 mt-2 h-1.5 overflow-hidden rounded-full"
        >
          <div className="bg-accent h-full rounded-full transition-[width]" style={{ width: `${(progress ?? 0) * 100}%` }} />
        </div>
      </Conditional.If>

      <div className="tablet:flex-col max-tablet:items-end max-tablet:p-1 flex">
        <textarea
          ref={field}
          rows={1}
          dir="auto"
          value={text}
          maxLength={MAX_LENGTH}
          readOnly={isUploading}
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={isSuggesting}
          aria-controls={isSuggesting ? listId : undefined}
          aria-activedescendant={isSuggesting ? `${listId}-${activeIndex}` : undefined}
          placeholder={label}
          enterKeyHint="send"
          onChange={handleChange}
          onSelect={handleSelect}
          onKeyDown={handleKeyDown}
          className="type-base text-fg placeholder:text-meta tablet:order-first tablet:px-4 tablet:pt-3 order-2 field-sizing-content max-h-40 min-h-9 w-full resize-none bg-transparent px-2 pt-2.5 pb-2 text-left outline-none rtl:text-right"
        />

        <div className="tablet:justify-between tablet:px-3 tablet:pb-2 tablet:flex contents">
          <span className="tablet:order-none order-1 flex">
            <button type="button" aria-label={t('photo.add')} title={t('photo.add')} onClick={handleOpenFiles} className={TOOL}>
              <Paperclip aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
            <input ref={filePicker} type="file" accept={PHOTO_TYPES} multiple hidden onChange={handleFiles} />
            <EmojiPicker colorPair={club.colorPair} onPick={handleEmoji}>
              <button type="button" aria-label={t('emojiPicker')} title={t('emojiPicker')} className={cn(TOOL, 'max-tablet:hidden')}>
                <Smile aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </button>
            </EmojiPicker>
          </span>

          <button
            type="submit"
            aria-label={t('composer.send')}
            aria-disabled={isEmpty || isUploading}
            className="bg-accent text-accent-fg hover:bg-accent-hover focus-ring tablet:order-none max-tablet:size-11 order-3 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md"
          >
            <ArrowRight aria-hidden="true" className="size-4.5 rtl:-scale-x-100" strokeWidth={2} />
          </button>
        </div>
      </div>
    </form>
  );
};

export default Composer;
