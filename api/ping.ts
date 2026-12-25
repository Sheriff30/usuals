/**
 * Called once a day (vercel.json): reaches the database, so Supabase's free tier doesn't pause the project. It only clears
 * rows nobody needs, so a call from anyone else does no harm; CRON_SECRET, when set, still turns them away.
 */
import { createClient } from '@supabase/supabase-js';

export async function GET(request: Request): Promise<Response> {
  const { CRON_SECRET, SUPABASE_SECRET_KEY, VITE_SUPABASE_URL } = process.env;
  if (CRON_SECRET && request.headers.get('authorization') !== `Bearer ${CRON_SECRET}`) return new Response(null, { status: 401 });
  if (!SUPABASE_SECRET_KEY || !VITE_SUPABASE_URL) return new Response(null, { status: 503 });

  const server = createClient(VITE_SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  // Clears uses that no longer count towards anyone's limit, which is also a real write.
  const { error } = await server
    .from('link_preview_uses')
    .delete()
    .lt('created_at', new Date(Date.now() - 24 * 3_600_000).toISOString());
  console.log(error ? `Ping failed: ${error.message}` : 'Ping reached the database');
  return new Response(null, { status: error ? 500 : 204 });
}
