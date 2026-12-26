"use client";

import { useEffect, useId, useState } from "react";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/routing";
import { changeChatMember, listChatFriends, setChatTheme } from "../actions";
import { chatThemes } from "../chat-options";
import { useTranslations } from "next-intl";
import { chatDisplayName } from "./chat-display";
import { useChat } from "./chat-provider";

export function ChatSettings({ conversationId }: { conversationId: string }) {
  const t = useTranslations("Chat");
  const { chats, viewerId, closePopup, refreshChats } = useChat();
  const chat = chats?.find(item => item.id === conversationId);
  const [open, setOpen] = useState(false);
  const [friends, setFriends] = useState<Awaited<ReturnType<typeof listChatFriends>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const themeId = useId();
  const router = useRouter();
  const isManager = chat?.role === "OWNER" || chat?.role === "ADMIN";
  const isGroup = chat?.type === "GROUP";

  useEffect(() => {
    if (!open || !isGroup || !isManager) return;
    let active = true;
    void listChatFriends().then(result => {
      if (active) setFriends(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [open, isGroup, isManager]);

  if (!chat) return null;

  async function change(operation: () => Promise<boolean>, leave = false) {
    setBusy(true);
    setFailed(false);
    try {
      if (!await operation()) throw new Error("Settings change was rejected");
      await refreshChats();
      if (leave) {
        setOpen(false);
        closePopup();
        router.push("/messages");
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const available = friends?.filter(friend => !chat.members.some(member => member.id === friend.id));

  return (
    <Dialog open={open} onOpenChange={value => { setOpen(value); setFailed(false); }}>
      <DialogTrigger asChild>
        <Button type="button" size="icon" variant="ghost" aria-label={isGroup ? t("members") : t("theme")}><Settings aria-hidden /></Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] max-w-[calc(100%-1rem)] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{isGroup ? t("members") : t("theme")}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          {(!isGroup || isManager) && (
            <div className="grid gap-1.5">
              <Label htmlFor={themeId}>{t("theme")}</Label>
              <select id={themeId} value={chat.themeColor ?? ""} disabled={busy}
                className="min-h-9 rounded-md border border-input bg-background px-3 text-sm"
                onChange={event => {
                  const theme = chatThemes.find(value => value === event.target.value) ?? null;
                  void change(() => setChatTheme(conversationId, theme));
                }}>
                <option value="">{t("defaultTheme")}</option>
                {chatThemes.map(theme => <option key={theme} value={theme}>{t(theme)}</option>)}
              </select>
            </div>
          )}
          {isGroup && (
            <>
              <ul className="divide-y">
                {chat.members.map(member => {
                  const canRemove = member.id !== viewerId && (chat.role === "OWNER"
                    || (chat.role === "ADMIN" && member.role === "MEMBER"));
                  const canSetRole = member.id !== viewerId && chat.role === "OWNER";
                  return (
                    <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">{chatDisplayName(member)}</p>
                        <p className="text-xs text-muted-foreground">{t(member.role.toLowerCase())}</p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {canSetRole && (
                          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void change(() =>
                            changeChatMember(conversationId, member.id, member.role === "ADMIN" ? "demote" : "promote"))}>
                            {member.role === "ADMIN" ? t("demote") : t("promote")}
                          </Button>
                        )}
                        {canRemove && (
                          <Button type="button" variant="ghost" size="sm" disabled={busy}
                            onClick={() => void change(() => changeChatMember(conversationId, member.id, "remove"))}>
                            {t("remove")}
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {isManager && (
                <section className="space-y-1">
                  <h3 className="text-sm font-medium">{t("friends")}</h3>
                  {available?.length ? (
                    <ul className="max-h-40 divide-y overflow-y-auto">
                      {available.map(friend => (
                        <li key={friend.id} className="flex items-center justify-between gap-2 py-1">
                          <span className="min-w-0 truncate text-sm">{chatDisplayName(friend)}</span>
                          <Button type="button" variant="outline" size="sm" disabled={busy}
                            onClick={() => void change(() => changeChatMember(conversationId, friend.id, "add"))}>
                            {t("add")}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted-foreground">{available ? t("noFriends") : t("loading")}</p>}
                </section>
              )}
              {chat.role !== "OWNER" && viewerId && (
                <Button type="button" variant="outline" disabled={busy}
                  onClick={() => void change(() => changeChatMember(conversationId, viewerId, "leave"), true)}>
                  {t("leave")}
                </Button>
              )}
            </>
          )}
          {failed && <p role="alert" className="text-sm text-destructive">{t("manageError")}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
