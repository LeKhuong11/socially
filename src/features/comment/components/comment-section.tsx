"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAppContext } from "@/components/providers/auth-provider";
import SignInModal from "@/features/auth/components/signin-modal";
import { createComment } from "@/features/comment/actions";
import type { PostComment } from "@/features/post/post.types";
import { CommentInput } from "./comment-input";
import { CommentItem } from "./comment-item";

const PAGE_SIZE = 3;
export type PreviewCommentHandler = (content: string, parentId?: string) => void;

export function CommentSection({ postId, comments, onPreviewComment }: {
  postId: string;
  comments: PostComment[];
  onPreviewComment?: PreviewCommentHandler;
}) {
  const t = useTranslations("Post");
  const { user } = useAppContext();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);

  async function submit(content: string) {
    if (onPreviewComment) {
      onPreviewComment(content, replyTo?.id);
      if (!replyTo) setLimit(comments.length + 1);
      setReplyTo(null);
      return true;
    }
    const result = await createComment(postId, content);
    if (result.success) setLimit(comments.length + 1);
    return result.success;
  }

  return (
    <section aria-label={t("discussion")} className="min-w-0 space-y-3">
      {comments.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
      <ul className="space-y-3">
        {comments.slice(0, limit).map((comment) =>
          <CommentItem key={comment.id} comment={comment} onReply={onPreviewComment ? setReplyTo : undefined} />)}
      </ul>
      {limit < comments.length && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setLimit(limit + PAGE_SIZE)}>{t("moreComments")}</Button>
      )}
      <div className="border-t pt-3">
        {replyTo && (
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{t("replyingTo", { name: replyTo.author.firstName })}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setReplyTo(null)}>{t("cancelReply")}</Button>
          </div>
        )}
        {onPreviewComment || user ? <CommentInput key={replyTo?.id ?? "post"} submit={submit} isReply={Boolean(replyTo)} /> : (
          <SignInModal><Button variant="outline" size="sm">{t("signIn")}</Button></SignInModal>
        )}
      </div>
    </section>
  );
}
