"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import { Send } from "lucide-react";

export function CommentInput({ submit, isReply, avatarUrl }: {
  submit: (content: string) => Promise<boolean>;
  isReply: boolean;
  avatarUrl: string | null;
}) {
  const t = useTranslations("Post");
  const id = useId();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const label = t(isReply ? "writeReply" : "write");
  return (
    <form className="space-y-2" onSubmit={async (event) => {
      event.preventDefault();
      if (!draft.trim() || pending) return;
      setPending(true);
      setError(false);
      try {
        if (await submit(draft.trim())) setDraft("");
        else setError(true);
      } catch {
        setError(true);
      } finally {
        setPending(false);
      }
    }}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="flex items-center gap-2.5">
        <Image src={avatarUrl || "/images/avatar-default.jpg"} alt="" width={36} height={36}
          unoptimized={Boolean(avatarUrl && !avatarUrl.startsWith("/images/"))}
          className="size-9 shrink-0 rounded-full object-cover" />
        <div className="flex h-10 min-w-0 flex-1 items-center rounded-full bg-muted pl-2 pr-1">
          <Input id={id} placeholder={label} value={draft} onChange={(event) => setDraft(event.target.value)}
            disabled={pending} maxLength={4000} className="h-8 min-w-0 flex-1 rounded-full border-0 bg-transparent text-sm shadow-none" />
          <Button type="submit" variant="ghost" size="icon" disabled={pending || !draft.trim()}
            aria-label={t(pending ? "sending" : "send")} className="size-8 shrink-0 rounded-full text-blue-700 dark:text-blue-300"><Send /></Button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{t("error")}</p>}
    </form>
  );
}
