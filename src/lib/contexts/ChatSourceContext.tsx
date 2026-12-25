'use client';

import { createContext, type ReactElement, type ReactNode, useContext } from 'react';

import type { ChatSource } from '@api/handlers/chatSource';

const ChatSourceContext = createContext<ChatSource | null>(null);

type ChatSourceProviderProps = { source: ChatSource; children: ReactNode };

/** Says whether the chat below reads from Supabase (a member) or from the browser (a guest). */
export function ChatSourceProvider({ source, children }: ChatSourceProviderProps): ReactElement {
  return <ChatSourceContext value={source}>{children}</ChatSourceContext>;
}

export const useChatSource = (): ChatSource => {
  const source = useContext(ChatSourceContext);
  if (!source) throw new Error('useChatSource must be used within a ChatSourceProvider');
  return source;
};
