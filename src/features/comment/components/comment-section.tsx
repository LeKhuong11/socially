"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAppContext } from "@/components/providers/auth-provider";
import SignInModal from "@/features/auth/components/signin-modal";
import { createComment } from "@/features/comment/actions";
import type { PostComment } from "@/features/post/post.types";
import { CommentInput } from "./comment-input";
import { CommentItem } from "./comment-item";

const PAGE_SIZE = 10;

function countComments(comments: PostComment[]) {
  return comments.reduce((total, comment) => total + 1 + (comment.replies?.length ?? 0), 0);
}
export function CommentSection({ postId, postAuthorId, comments, canComment, children }: {
  postId: string;
  postAuthorId: string;
  comments: PostComment[];
  canComment: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("Post");
  const { user } = useAppContext();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const shown = comments.slice(0, limit);

  async function submit(content: string) {
    const result = await createComment(postId, content, replyTo?.id);
    if (result.success) {
      if (!replyTo) setLimit(comments.length + 1);
      setReplyTo(null);
    }
    return result.success;
  }

  return (
    <section aria-label={t("discussion")} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className={cn("min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain", children ? "px-4 py-4 sm:px-5" : undefined)}>
        {children}
        {comments.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
        <ul className="space-y-3">
          {shown.map((comment) =>
            <CommentItem key={comment.id} comment={comment} postAuthorId={postAuthorId}
              onReply={user && canComment ? setReplyTo : undefined} />)}
        </ul>
        {limit < comments.length && (
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" className="px-0" onClick={() => setLimit(limit + PAGE_SIZE)}>
              {t("moreComments")}
            </Button>
            <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
              {t("commentProgress", { shown: countComments(shown), total: countComments(comments) })}
            </span>
          </div>
        )}
      </div>
      <div className={cn("mt-3 shrink-0 border-t pt-3", children ? "mt-0 bg-card px-4 py-3" : undefined)}>
        {replyTo && (
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{t("replyingTo", { name: replyTo.author.firstName })}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setReplyTo(null)}>{t("cancelReply")}</Button>
          </div>
        )}
        {!canComment ? <p className="text-sm text-muted-foreground">{t("commentRestricted")}</p> : user ? (
          <CommentInput key={replyTo?.id ?? "post"} submit={submit} isReply={Boolean(replyTo)} avatarUrl={user.avatarUrl} />
        ) : (
          <SignInModal><Button variant="outline" size="sm">{t("signIn")}</Button></SignInModal>
        )}
      </div>
    </section>
  );
}
