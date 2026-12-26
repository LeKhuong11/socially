"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { setChatReaction } from "../actions";
import { chatReactions } from "../chat-options";
import type { ChatMessage } from "../chat-types";
import { chatDisplayName, chatThemeClasses } from "./chat-display";
import { useChat } from "./chat-provider";

export function MessageList({ conversationId }: { conversationId: string }) {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const { chats, rooms, viewerId, loadMessages } = useChat();
  const room = rooms[conversationId];
  const chat = chats?.find(item => item.id === conversationId);
  const messages = room?.page?.messages;
  const scroller = useRef<HTMLDivElement>(null);
  const position = useRef<{ height: number; top: number } | null>(null);
  const nearBottom = useRef(true);
  const [reactionError, setReactionError] = useState(false);
  const lastId = messages?.at(-1)?.id;
  const firstId = messages?.[0]?.id;
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const calendarDate = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const days = new Map<string, ChatMessage[]>();
  for (const message of messages ?? []) {
    const day = new Date(message.createdAt).toDateString();
    const group = days.get(day);
    if (group) group.push(message);
    else days.set(day, [message]);
  }

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (position.current && !room?.loadingOlder) {
      element.scrollTop = position.current.top + element.scrollHeight - position.current.height;
      position.current = null;
    } else if (!position.current && nearBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [firstId, lastId, room?.loadingOlder]);

  return (
    <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4"
      onScroll={event => {
        const element = event.currentTarget;
        nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
      }}>
      {room?.page?.nextCursor && (
        <Button type="button" size="sm" variant="outline" className="mx-auto flex"
          disabled={room.loadingOlder} onClick={() => {
            const element = scroller.current;
            if (element) position.current = { height: element.scrollHeight, top: element.scrollTop };
            void loadMessages(conversationId, true);
          }}>
          {room.loadingOlder ? t("loading") : t("older")}
        </Button>
      )}
      {reactionError && <p role="alert" className="text-sm text-destructive">{t("manageError")}</p>}
      {messages?.length === 0 && <p className="text-center text-sm text-muted-foreground">{t("empty")}</p>}
      {Array.from(days, ([day, group]) => (
        <section key={day} aria-label={calendarDate.format(new Date(group[0].createdAt))}>
          <div className="pointer-events-none sticky top-0 z-10 flex justify-center py-1">
            <span className="rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
              {day === today.toDateString() ? t("today") : day === yesterday.toDateString() ? t("yesterday")
                : calendarDate.format(new Date(group[0].createdAt))}
            </span>
          </div>
          <ol className="space-y-3">
            {group.map(message => {
              const own = !!viewerId && message.senderId === viewerId;
              const member = chat?.members.find(person => person.id === message.senderId);
              const sender = member ? chatDisplayName(member) : t("unknown");
              const ownReaction = message.reactions.find(reaction => reaction.userId === viewerId)?.emoji;
              const grouped = new Map<string, number>();
              for (const reaction of message.reactions) grouped.set(reaction.emoji, (grouped.get(reaction.emoji) ?? 0) + 1);
              return (
                <li key={message.id} className={cn("flex flex-col", own ? "items-end" : "items-start")}>
                  <div className="max-w-[85%] space-y-1">
                    <div className="text-xs font-medium text-muted-foreground">{sender}</div>
                    <div className={cn("w-fit max-w-full rounded-lg px-3 py-2", own
                      ? chatThemeClasses[chat?.themeColor ?? ""]?.bubble ?? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground")}>
                      {message.type === "STICKER" && message.sticker ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={message.sticker.imageUrl} alt={t("stickerImage")} className="size-20 object-contain" />
                      ) : (
                        <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">
                          {message.content ?? (message.type === "MEDIA" ? t("attachment") : message.type === "POST_SHARE" ? t("sharedPost") : t("fallback"))}
                        </p>
                      )}
                      <time className="mt-1 block text-[10px] tabular-nums opacity-80" dateTime={message.createdAt}>
                        {time.format(new Date(message.createdAt))}
                      </time>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {Array.from(grouped).map(([emoji, count]) => (
                        <span key={emoji} className="rounded-full border px-1.5 text-xs">{emoji} {count}</span>
                      ))}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" size="icon" variant="ghost" className="size-7" aria-label={t("reaction")}>
                            <Smile aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {chatReactions.map(emoji => (
                            <DropdownMenuItem key={emoji} onSelect={async () => {
                              setReactionError(false);
                              try {
                                if (!await setChatReaction(conversationId, message.id, ownReaction === emoji ? null : emoji)) {
                                  throw new Error("Reaction was rejected");
                                }
                                await loadMessages(conversationId);
                              } catch {
                                setReactionError(true);
                              }
                            }}>{ownReaction === emoji ? `✓ ${emoji}` : emoji}</DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
