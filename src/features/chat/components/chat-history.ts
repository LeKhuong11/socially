import type { ChatCursor, ChatMessage } from "../chat-types";

export type ChatPage = { messages: ChatMessage[]; nextCursor: ChatCursor | null };
type ReadPage = (cursor?: ChatCursor) => Promise<ChatPage | null>;

function compareMessages(a: ChatMessage, b: ChatMessage) {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

export async function refreshChatHistory(readPage: ReadPage, oldest?: ChatMessage): Promise<ChatPage | null> {
  let page = await readPage();
  if (!page || !oldest) return page;

  const pages = [page.messages];
  // Refresh the previously loaded range so reactions and lost messages are reconciled together.
  while (page.nextCursor && page.messages[0] && compareMessages(page.messages[0], oldest) > 0) {
    page = await readPage(page.nextCursor);
    if (!page) return null;
    pages.push(page.messages);
  }

  const incoming = pages.reverse().flat();
  const messages = incoming.filter(message => compareMessages(message, oldest) >= 0);
  const first = messages[0];
  if (first && incoming.length > messages.length) {
    return { messages, nextCursor: { id: first.id, createdAt: first.createdAt } };
  }
  return first ? { messages, nextCursor: page.nextCursor } : { messages: incoming, nextCursor: page.nextCursor };
}

export function prependChatHistory(previous: ChatPage, older: ChatPage): ChatPage {
  const messages = Array.from(new Map([...older.messages, ...previous.messages].map(message => [message.id, message])).values())
    .sort(compareMessages);
  return { messages, nextCursor: older.nextCursor };
}
