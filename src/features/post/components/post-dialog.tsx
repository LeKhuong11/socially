"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDistanceToNow } from "date-fns";
import { enUS, vi } from "date-fns/locale";
import { MessageCircleIcon } from "lucide-react";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAppContext } from "@/components/providers/auth-provider";
import { createComment } from "@/features/comment/actions";
import type { getPosts } from "@/features/post/server/queries";
import SignInModal from "@/features/auth/components/signin-modal";
import { PostImages } from "./post-images";

type Post = Awaited<ReturnType<typeof getPosts>>[number];

export function PostDialog({ post }: { post: Post }) {
  const t = useTranslations("Post");
  const locale = useLocale();
  const { user } = useAppContext();
  const [draft, setDraft] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasError, setHasError] = useState(false);
  const authorName = [post.author.firstName, post.author.lastName].filter(Boolean).join(" ") || post.author.username;

  async function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setHasError(false);
    try {
      const result = await createComment(post.id, draft);
      if (result.success) setDraft("");
      else setHasError(true);
    } catch {
      setHasError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-blue-500"
          aria-label={t("comments", { count: post._count.comments })}>
          <MessageCircleIcon className="size-5" />
          {post._count.comments}
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-xl flex-col overflow-hidden rounded-lg p-4 sm:p-6"
      >
        <DialogTitle className="break-words pr-8">{t("title", { name: authorName })}</DialogTitle>
        <div className="min-h-0 space-y-4 overflow-y-auto">
          {post.content && <p className="whitespace-pre-wrap break-words text-sm">{post.content}</p>}
          <PostImages images={post.media.map(({ media }) => media.url)} />
          <div className="space-y-3 border-t pt-4">
            {post.comments.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
            {post.comments.map((comment) => (
              <div key={comment.id} className="flex gap-2">
                <Avatar className="size-8 shrink-0">
                  <AvatarImage src={comment.author.avatarUrl || "/images/avatar-default.jpg"} />
                </Avatar>
                <div className="min-w-0">
                  <div className="rounded-lg bg-muted px-3 py-2 text-sm">
                    <p className="break-words font-semibold">
                      {[comment.author.firstName, comment.author.lastName].filter(Boolean).join(" ") || comment.author.username}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{comment.content}</p>
                  </div>
                  <time dateTime={new Date(comment.createdAt).toISOString()} className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true, locale: locale === "vi" ? vi : enUS })}
                  </time>
                </div>
              </div>
            ))}
          </div>
        </div>
        {user ? (
          <form onSubmit={submitComment} className="space-y-2 border-t pt-3">
            <Textarea
              aria-label={t("write")}
              placeholder={t("write")}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={isSubmitting}
              className="resize-none"
            />
            {hasError && <p role="alert" className="text-sm text-destructive">{t("error")}</p>}
            <Button type="submit" size="sm" disabled={isSubmitting || !draft.trim()}>
              {isSubmitting ? t("sending") : t("send")}
            </Button>
          </form>
        ) : (
          <SignInModal>
            <Button variant="outline" className="self-start">{t("signIn")}</Button>
          </SignInModal>
        )}
      </DialogContent>
    </Dialog>
  );
}
