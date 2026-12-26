"use client";

import { ArrowLeft, UsersRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { chatTitle } from "./chat-display";
import { useChat } from "./chat-provider";
import { ConversationPanel } from "./conversation-panel";
import { CreateGroupDialog } from "./create-group-dialog";

export function MessagesPage({ conversationId }: { conversationId?: string }) {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const { chats, listError, refreshChats, viewerId } = useChat();
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });

  if (!viewerId) return <Link href="/auth" className="text-sm underline">{t("signIn")}</Link>;

  return (
    <div data-messages-view className="mx-auto flex h-[calc(100dvh-var(--social-header-height)-2*var(--social-layout-gap))] min-h-96 w-full min-w-0 max-w-screen-xl flex-col overflow-hidden rounded-lg border bg-card lg:grid lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className={cn("min-h-0 min-w-0 flex-col border-r", conversationId ? "hidden lg:flex" : "flex")}>
        <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b p-2">
          <h1 className="text-base font-semibold">{t("title")}</h1>
          <CreateGroupDialog />
        </header>
        {listError && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2">
            <p role="alert" className="text-sm text-destructive">{t("error")}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void refreshChats()}>{t("retry")}</Button>
          </div>
        )}
        {!chats && !listError && <p role="status" className="p-3 text-sm text-muted-foreground">{t("loading")}</p>}
        {chats?.length === 0 && <p className="p-3 text-sm text-muted-foreground">{t("noChats")}</p>}
        <nav aria-label={t("title")} className="min-h-0 overflow-y-auto">
          <ul className="divide-y">
            {chats?.map(chat => {
              const title = chatTitle(chat, viewerId, t("title"));
              const other = chat.type === "DIRECT" ? chat.members.find(member => member.id !== viewerId) : null;
              const last = chat.lastMessage;
              const sender = last?.senderId === viewerId ? t("you") : last?.senderName ?? t("unknown");
              const preview = last?.type === "STICKER" ? t("stickerImage")
                : last?.content ?? (last?.type === "MEDIA" ? t("attachment")
                  : last?.type === "POST_SHARE" ? t("sharedPost") : t("fallback"));
              return (
                <li key={chat.id}>
                  <Link href={`/messages/${chat.id}`} aria-current={conversationId === chat.id ? "page" : undefined}
                    className="flex min-h-16 items-center gap-3 px-3 py-2 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:bg-muted">
                    <Avatar>
                      {other && <AvatarImage alt="" src={other.avatarUrl || "/images/avatar-default.jpg"} className="object-cover" />}
                      <AvatarFallback>{chat.type === "GROUP" ? <UsersRound aria-hidden className="size-4" /> : title.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                    <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5">
                      <span className="truncate font-semibold">{title}</span>
                      {last && (
                        <time className="text-xs tabular-nums text-muted-foreground" dateTime={last.createdAt}>
                          {time.format(new Date(last.createdAt))}
                        </time>
                      )}
                      <span className={cn("col-start-1 truncate text-xs", chat.unreadCount ? "font-semibold" : "text-muted-foreground")}>
                        {last ? `${sender}: ${preview}` : t("empty")}
                      </span>
                      {chat.unreadCount > 0 && (
                        <span className="col-start-2 justify-self-end rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                          <span className="sr-only">{t("unread")} </span>{chat.unreadCount}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      {conversationId ? (
        <ConversationPanel key={conversationId} conversationId={conversationId} className="flex-1" actions={
          <Button asChild size="sm" variant="ghost" className="lg:hidden">
            <Link href="/messages"><ArrowLeft aria-hidden />{t("title")}</Link>
          </Button>
        } />
      ) : (
        <p className="hidden self-center text-center text-sm text-muted-foreground lg:block">{t("selectChat")}</p>
      )}
    </div>
  );
}
