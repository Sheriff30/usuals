/**
 * POST { messageId }: looks at the first link in a message its caller can read, and stores what the page says about
 * itself with the message. The database then tells everyone in the channel. The message was sent long before.
 */
import { createClient } from '@supabase/supabase-js';

import { fetchPage, RefusedAddressError } from './_lib/publicFetch.js';
import { firstLink, readPreview } from './_lib/readPreview.js';

const FRESH_MS = 7 * 24 * 3_600_000;
/** A page that had nothing to show is asked again sooner. */
const EMPTY_FRESH_MS = 3_600_000;
const HOURLY_LIMIT = 60;

const answer = (status: number) => new Response(null, { status });

export async function POST(request: Request): Promise<Response> {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: publicKey, SUPABASE_SECRET_KEY: secretKey } = process.env;
  const authorization = request.headers.get('authorization');
  if (!url || !publicKey || !secretKey) return answer(503);
  if (!authorization) return answer(401);

  const { messageId } = (await request.json().catch(() => ({}))) as { messageId?: unknown };
  if (typeof messageId !== 'string') return answer(400);

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const caller = createClient(url, publicKey, { ...options, global: { headers: { Authorization: authorization } } });
  const { data: user } = await caller.auth.getUser(authorization.replace(/^Bearer /, ''));
  if (!user.user) return answer(401);

  // Read as the caller, so nobody can point this at a message they can't see. Only its author may ask.
  const { data: message } = await caller.from('messages').select('id, author_id, body, link_preview').eq('id', messageId).maybeSingle();
  if (!message || message.author_id !== user.user.id) return answer(404);
  const link = firstLink(message.body);
  if (!link || message.link_preview) return answer(204);

  const server = createClient(url, secretKey, options);
  const { data: known } = await server.from('link_previews').select('preview, fetched_at').eq('url', link).maybeSingle();
  const age = known ? Date.now() - Date.parse(known.fetched_at) : Infinity;
  let preview = known?.preview ?? null;

  if (age > (preview ? FRESH_MS : EMPTY_FRESH_MS)) {
    const { count } = await server
      .from('link_preview_uses')
      .select('*', { count: 'exact', head: true })
      .eq('profile_id', user.user.id)
      .gte('created_at', new Date(Date.now() - 3_600_000).toISOString());
    if ((count ?? 0) >= HOURLY_LIMIT) return answer(429);
    await server.from('link_preview_uses').insert({ profile_id: user.user.id });

    try {
      const page = await fetchPage(link);
      preview = page && readPreview(page.html, page.url);
    } catch (error) {
      preview = null;
      console.log(error instanceof RefusedAddressError ? `Refused before connecting: ${link}` : `No preview: ${link}`);
    }
    await server.from('link_previews').upsert({ url: link, preview, fetched_at: new Date().toISOString() });
  }

  if (preview) await server.from('messages').update({ link_preview: preview }).eq('id', messageId);
  return answer(204);
}
