import { Parser } from 'htmlparser2';

export type LinkPreview = {
  url: string;
  title: string;
  description?: string;
  siteName?: string;
  image?: { url: string; width?: number; height?: number };
};

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 400;

const tidy = (value: string | undefined, max: number) => value?.replaceAll(/\s+/g, ' ').trim().slice(0, max) || undefined;

/** The first web address in a message, without the full stop after it. */
export const firstLink = (body: string): string | undefined => /https?:\/\/[^\s<]+[^\s<.,:;"')\]!?]/.exec(body)?.[0];

/** What a page says about itself, or null when it says nothing worth showing. */
export function readPreview(html: string, url: string): LinkPreview | null {
  const meta = new Map<string, string>();
  let title = '';
  let isInTitle = false;

  const parser = new Parser({
    onopentag(name, attributes) {
      if (name === 'title' && !title) isInTitle = true;
      const key = (attributes.property ?? attributes.name)?.toLowerCase();
      if (name === 'meta' && key && attributes.content && !meta.has(key)) meta.set(key, attributes.content);
    },
    ontext(text) {
      if (isInTitle) title += text;
    },
    onclosetag(name) {
      if (name === 'title') isInTitle = false;
    },
  });
  parser.end(html);

  const shownTitle = tidy(meta.get('og:title') ?? title, MAX_TITLE);
  if (!shownTitle) return null;

  const size = (key: string) => {
    const value = Number(meta.get(key));
    return Number.isInteger(value) && value > 0 ? value : undefined;
  };
  const image = (() => {
    try {
      const address = new URL(meta.get('og:image') ?? '', url);
      return meta.has('og:image') && address.protocol === 'https:' ? address.href : undefined;
    } catch {
      return undefined;
    }
  })();

  return {
    url,
    title: shownTitle,
    description: tidy(meta.get('og:description') ?? meta.get('description'), MAX_DESCRIPTION),
    siteName: tidy(meta.get('og:site_name'), MAX_TITLE) ?? new URL(url).hostname.replace(/^www\./, ''),
    ...(image && { image: { url: image, width: size('og:image:width'), height: size('og:image:height') } }),
  };
}
