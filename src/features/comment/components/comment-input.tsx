"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function CommentInput({ submit, isReply }: { submit: (content: string) => Promise<boolean>; isReply: boolean }) {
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
      <Textarea id={id} placeholder={label} value={draft} onChange={(event) => setDraft(event.target.value)}
        disabled={pending} className="min-h-16 resize-y rounded-lg text-sm" />
      {error && <p role="alert" className="text-sm text-destructive">{t("error")}</p>}
      <Button type="submit" size="sm" disabled={pending || !draft.trim()}>{t(pending ? "sending" : "send")}</Button>
    </form>
  );
}
