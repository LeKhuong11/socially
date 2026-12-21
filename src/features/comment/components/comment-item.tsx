"use client";

import Image from "next/image";
import { useState } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { PostComment } from "@/features/post/post.types";

export function CommentItem({ comment, postAuthorId, onReply }: {
  comment: PostComment;
  postAuthorId: string;
  onReply?: (comment: PostComment) => void;
}) {
  const t = useTranslations("Post");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const [expanded, setExpanded] = useState(false);
  const author = [comment.author.firstName, comment.author.lastName].filter(Boolean).join(" ") || comment.author.username;
  const replies = comment.replies ?? [];
  const createdAt = new Date(comment.createdAt);
  const minutes = Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / 60_000));
  const relativeTime = minutes < 1 ? t("commentNow") : minutes < 60 ? t("commentMinutes", { count: minutes })
    : minutes < 1440 ? t("commentHours", { count: Math.floor(minutes / 60) })
    : t("commentDays", { count: Math.floor(minutes / 1440) });
  return (
    <li className="flex min-w-0 gap-2">
      <Image src={comment.author.avatarUrl || "/images/avatar-default.jpg"} alt="" width={32} height={32}
        unoptimized={!comment.author.avatarUrl?.startsWith("/images/")} className="size-8 shrink-0 rounded-full object-cover" />
      <div className="min-w-0 flex-1">
        <div className="rounded-lg bg-muted px-3 py-2">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="break-words font-semibold">{author}</span>
            {comment.author.id === postAuthorId && (
              <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">
                {t("commentAuthor")}
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap break-words">{comment.content}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2">
          <time dateTime={createdAt.toISOString()} title={format.dateTime(createdAt, { dateStyle: "medium", timeStyle: "short" })}
            className="text-xs text-muted-foreground">
            {relativeTime}
          </time>
          {onReply && <Button type="button" variant="ghost" size="sm" onClick={() => {
            setExpanded(true);
            onReply(comment);
          }}>{t("reply")}</Button>}
          {replies.length > 0 && (
            <Button type="button" variant="ghost" size="sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? t("hideReplies") : t("showReplies", { count: replies.length })}
            </Button>
          )}
        </div>
        {expanded && replies.length > 0 && (
          <ul className="mt-2 space-y-2 border-l pl-2">
            {replies.map((reply) => <CommentItem key={reply.id} comment={reply} postAuthorId={postAuthorId} />)}
          </ul>
        )}
      </div>
    </li>
  );
}
