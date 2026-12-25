import type { Session } from '@contexts';

export type Credentials = { email: string; password: string };

export type AccountForCreateDto = Credentials & { displayName: string };

// Supabase loads when it is first needed: the sign-in pages are a signed-out visitor's first load, and a guest never
// needs it. Its own module, so no barrel pulls it into the entry chunk.
const client = async () => (await import('@api/config/SupabaseClient')).supabase;

type SupabaseUser = { id: string; email?: string; user_metadata: Record<string, unknown> };

/**
 * The kit's session: who is signed in, for the guard and the interface. Supabase keeps and refreshes the real tokens
 * itself, so `token` only says that a session exists.
 */
const toSession = (user: SupabaseUser): Session => ({
  token: user.id,
  user: { userId: user.id, email: user.email ?? '', name: String(user.user_metadata.display_name ?? '') },
});

export const authApi = {
  /** Fails with `status: 401` when the email or password is wrong. */
  async signIn(credentials: Credentials): Promise<Session> {
    const { data, error } = await (await client()).auth.signInWithPassword(credentials);
    if (error) throw error.code === 'invalid_credentials' ? { status: 401, message: error.message } : error;
    return toSession(data.user);
  },

  /** Null when the address has to be confirmed first: Supabase has sent the email. */
  async signUp({ email, password, displayName }: AccountForCreateDto): Promise<Session | null> {
    const { data, error } = await (
      await client()
    ).auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName }, emailRedirectTo: `${window.location.origin}/auth/login` },
    });
    if (error) throw error;
    return data.session ? toSession(data.session.user) : null;
  },

  /** Ends the session on this device. */
  async signOut(): Promise<void> {
    const { error } = await (await client()).auth.signOut({ scope: 'local' });
    if (error) throw error;
  },

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await (
      await client()
    ).auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  },

  /** Sets a new password for whoever followed the link in the reset email. */
  async setPassword(password: string): Promise<Session> {
    const { data, error } = await (await client()).auth.updateUser({ password });
    if (error) throw error;
    return toSession(data.user);
  },

  /** Calls `onEnded` when Supabase has no session any more (signed out elsewhere, or it could not be refreshed). */
  async onSessionEnded(onEnded: () => void): Promise<void> {
    (await client()).auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) onEnded();
    });
  },
};
