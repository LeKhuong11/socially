"use client";

import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { realtimeEvents } from "@/lib/realtime-events";
import { useTranslations } from "next-intl";
import { chatTitle } from "./chat-display";
import { useChat } from "./chat-provider";
import { ChatSettings } from "./chat-settings";
import { MessageComposer } from "./message-composer";
import { MessageList } from "./message-list";

export function ConversationPanel({ conversationId, actions, className }: {
  conversationId: string;
  actions?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("Chat");
  const { chats, rooms, viewerId, loadMessages, markRead } = useChat();
  const room = rooms[conversationId];
  const chat = chats?.find(item => item.id === conversationId);
  const latestId = room?.page?.messages.at(-1)?.id;
  const title = chat ? chatTitle(chat, viewerId, t("title")) : t("title");

  useEffect(() => {
    const refresh = () => void loadMessages(conversationId);
    refresh();
    window.addEventListener(realtimeEvents.chatChanged, refresh);
    return () => window.removeEventListener(realtimeEvents.chatChanged, refresh);
  }, [conversationId, loadMessages]);

  useEffect(() => {
    if (!latestId) return;
    const read = () => void markRead(conversationId, latestId);
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [conversationId, latestId, markRead]);

  return (
    <section aria-label={title} className={cn("flex min-h-0 min-w-0 flex-col bg-card text-card-foreground", className)}>
      <header className="flex min-h-12 shrink-0 items-center gap-1 border-b px-2">
        <h2 className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">{title}</h2>
        <ChatSettings conversationId={conversationId} />
        {actions}
      </header>
      {room?.status === "unavailable" ? (
        <p role="alert" className="p-4 text-sm text-muted-foreground">{t("unavailable")}</p>
      ) : (
        <>
          {room?.status === "error" && (
            <div className="flex items-center justify-between gap-2 border-b p-2">
              <p role="alert" className="text-sm text-destructive">{t("error")}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void loadMessages(conversationId)}>{t("retry")}</Button>
            </div>
          )}
          {(!room || room.status === "loading") && (
            <p role="status" className="p-4 text-sm text-muted-foreground">{t("loading")}</p>
          )}
          {room?.page && (
            <>
              <MessageList key={conversationId} conversationId={conversationId} />
              <MessageComposer key={conversationId} conversationId={conversationId} />
            </>
          )}
        </>
      )}
    </section>
  );
}
