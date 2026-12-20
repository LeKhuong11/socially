"use client";

import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CommentSection, type PreviewCommentHandler } from "@/features/comment/components/comment-section";
import type { PostComment, PostView } from "../post.types";
import { PostImages } from "./post-images";

export function PostDialog({ post, comments, onPreviewComment }: {
  post: PostView;
  comments: PostComment[];
  onPreviewComment?: PreviewCommentHandler;
}) {
  const t = useTranslations("Post");
  const author = [post.author.firstName, post.author.lastName].filter(Boolean).join(" ") || post.author.username;
  const count = onPreviewComment
    ? comments.reduce((total, comment) => total + 1 + (comment.replies?.length ?? 0), 0)
    : post._count.comments;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-blue-600"
          aria-label={t("comments", { count })}>
          <MessageCircle className="size-5" />{count}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-xl overflow-y-auto rounded-lg p-4 sm:p-5">
        <DialogTitle className="break-words pr-8">{t("title", { name: author })}</DialogTitle>
        {post.content && <p className="whitespace-pre-wrap break-words text-sm">{post.content}</p>}
        <PostImages images={post.media.map(({ media }) => media.url)} />
        <CommentSection postId={post.id} comments={comments} onPreviewComment={onPreviewComment} />
      </DialogContent>
    </Dialog>
  );
}
