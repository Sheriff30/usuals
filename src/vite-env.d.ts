/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  /** The publishable key only: it is public by design, and the database's policies protect the data. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}
