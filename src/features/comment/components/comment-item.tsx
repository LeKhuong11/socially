"use client";

import Image from "next/image";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { PostComment } from "@/features/post/post.types";

export function CommentItem({ comment, onReply }: { comment: PostComment; onReply?: (comment: PostComment) => void }) {
  const t = useTranslations("Post");
  const format = useFormatter();
  const [expanded, setExpanded] = useState(false);
  const author = [comment.author.firstName, comment.author.lastName].filter(Boolean).join(" ") || comment.author.username;
  const replies = comment.replies ?? [];
  return (
    <li className="flex min-w-0 gap-2">
      <Image src={comment.author.avatarUrl || "/images/avatar-default.jpg"} alt="" width={32} height={32}
        unoptimized={!comment.author.avatarUrl?.startsWith("/images/")} className="size-8 shrink-0 rounded-full object-cover" />
      <div className="min-w-0 flex-1">
        <div className="rounded-lg bg-muted px-3 py-2">
          <p className="break-words font-semibold">{author}</p>
          <p className="whitespace-pre-wrap break-words">{comment.content}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2">
          <time dateTime={new Date(comment.createdAt).toISOString()} className="text-xs text-muted-foreground">
            {format.dateTime(comment.createdAt, { dateStyle: "medium" })}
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
          <ul className="mt-2 space-y-2 border-l pl-2">{replies.map((reply) => <CommentItem key={reply.id} comment={reply} />)}</ul>
        )}
      </div>
    </li>
  );
}
