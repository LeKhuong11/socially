"use client";

import { useEffect, useId, useState } from "react";
import { UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/routing";
import { createGroupChat, listChatFriends } from "../actions";
import { useTranslations } from "next-intl";
import { chatDisplayName } from "./chat-display";
import { useChat } from "./chat-provider";

export function CreateGroupDialog() {
  const t = useTranslations("Chat");
  const router = useRouter();
  const { refreshChats } = useChat();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [friends, setFriends] = useState<Awaited<ReturnType<typeof listChatFriends>> | null>(null);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const nameId = useId();

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listChatFriends().then(result => {
      if (active) setFriends(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={value => {
      setOpen(value);
      setFailed(false);
      setMemberIds([]);
      if (value) setFriends(null);
    }}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline"><UsersRound aria-hidden />{t("createGroup")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] max-w-[calc(100%-1rem)] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{t("createGroup")}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={async event => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
          if (!name || busy) return;
          setBusy(true);
          setFailed(false);
          try {
            const group = await createGroupChat(name, memberIds);
            if (!group) throw new Error("Group was rejected");
            setOpen(false);
            void refreshChats();
            router.push(`/messages/${group.id}`);
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}>
          <div className="grid gap-1">
            <Label htmlFor={nameId}>{t("groupName")}</Label>
            <Input id={nameId} name="name" required maxLength={150} disabled={busy} />
          </div>
          <fieldset className="max-h-40 space-y-1 overflow-y-auto" disabled={busy}>
            <legend className="text-sm font-medium">{t("friends")}</legend>
            {friends?.length ? friends.map(friend => (
              <label key={friend.id} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={memberIds.includes(friend.id)}
                  onChange={event => setMemberIds(ids => event.target.checked
                    ? [...ids, friend.id]
                    : ids.filter(id => id !== friend.id))} />
                <span className="min-w-0 truncate">{chatDisplayName(friend)}</span>
              </label>
            )) : <p className="text-sm text-muted-foreground">{friends ? t("noFriends") : t("loading")}</p>}
          </fieldset>
          {failed && <p role="alert" className="text-sm text-destructive">{t("manageError")}</p>}
          <Button type="submit" disabled={busy || memberIds.length < 2}>{t("create")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
