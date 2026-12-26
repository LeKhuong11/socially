"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Send, Smile, Sticker } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useChat } from "./chat-provider";
import { chatThemeClasses } from "./chat-display";
import { EmojiPicker } from "./emoji-picker";
import { StickerPicker } from "./sticker-picker";

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const t = useTranslations("Chat");
  const { chats, rooms, setDraft, send, discard } = useChat();
  const [picker, setPicker] = useState<"emoji" | "sticker" | null>(null);
  const pickerId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const draft = rooms[conversationId]?.draft ?? "";
  const pending = rooms[conversationId]?.pending;
  const disabled = !!pending;
  const theme = chats?.find(chat => chat.id === conversationId)?.themeColor;

  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;

    function resize(element: HTMLTextAreaElement) {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
    }

    resize(field);
    let width = field.clientWidth;
    const observer = new ResizeObserver(() => {
      if (field.clientWidth === width) return;
      width = field.clientWidth;
      resize(field);
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [draft]);

  function insertEmoji(value: string) {
    const selection = input.current;
    const start = selection?.selectionStart ?? draft.length;
    const end = selection?.selectionEnd ?? start;
    const next = draft.slice(0, start) + value + draft.slice(end);
    if (next.length > 4000) return;
    setDraft(conversationId, next);
    input.current?.focus();
    requestAnimationFrame(() => input.current?.setSelectionRange(start + value.length, start + value.length));
    setPicker(null);
  }

  return (
    <form
      className="space-y-2 border-t p-3"
      onSubmit={event => {
        event.preventDefault();
        if (!disabled && draft.trim()) {
          setPicker(null);
          void send(conversationId, { type: "TEXT", content: draft.trim(), clientMessageId: crypto.randomUUID() });
        }
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && picker) {
          event.stopPropagation();
          setPicker(null);
          input.current?.focus();
        }
      }}
    >
      {pending?.status === "failed" && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">{t("sendError")}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void send(conversationId, pending.input)}>{t("retry")}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => discard(conversationId)}>{t("discard")}</Button>
        </div>
      )}
      {picker && (
        <div id={pickerId}>
          {picker === "emoji" ? <EmojiPicker onSelect={insertEmoji} /> : (
            <StickerPicker onSelect={stickerId => {
              setPicker(null);
              void send(conversationId, { type: "STICKER", stickerId, clientMessageId: crypto.randomUUID() });
            }} />
          )}
        </div>
      )}
      <div className="flex items-end gap-1">
        <Button type="button" size="icon" variant="ghost" aria-label={t("emoji")} aria-expanded={picker === "emoji"} aria-controls={picker ? pickerId : undefined}
          disabled={disabled} onClick={() => setPicker(picker === "emoji" ? null : "emoji")}>
          <Smile aria-hidden />
        </Button>
        <Button type="button" size="icon" variant="ghost" aria-label={t("sticker")} aria-expanded={picker === "sticker"} aria-controls={picker ? pickerId : undefined}
          disabled={disabled} onClick={() => setPicker(picker === "sticker" ? null : "sticker")}>
          <Sticker aria-hidden />
        </Button>
        <Textarea ref={input} rows={1} maxLength={4000} aria-label={t("message")} placeholder={t("message")}
          className="max-h-32 min-h-9 min-w-0 resize-none overflow-y-auto rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          disabled={pending?.status === "failed"} value={draft}
          onKeyDown={event => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            if (!event.repeat && !disabled && draft.trim()) event.currentTarget.form?.requestSubmit();
          }}
          onChange={event => setDraft(conversationId, event.target.value)} />
        <Button type="submit" size="icon" className={cn("rounded-full", theme && chatThemeClasses[theme]?.send)}
          disabled={disabled || !draft.trim()} aria-label={t("send")}>
          <Send aria-hidden />
        </Button>
      </div>
      {pending?.status === "sending" && <p role="status" className="text-sm text-muted-foreground">{t("sending")}</p>}
    </form>
  );
}
