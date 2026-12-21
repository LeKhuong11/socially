"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CommentSection } from "@/features/comment/components/comment-section";
import type { PostComment, PostView } from "../post.types";
import { PostImages } from "./post-images";
import { PostHeader } from "./post-header";
import { PostContent } from "./post-content";

export function PostDialog({ post, comments, actions, photoPanel }: {
  post: PostView;
  comments: PostComment[];
  actions: ReactNode;
  photoPanel: ReactNode;
}) {
  const t = useTranslations("Post");
  const author = [post.author.firstName, post.author.lastName].filter(Boolean).join(" ") || post.author.username;
  const count = post._count.comments;

  const images = post.media.map(({ media }) => media.url);
  const discussion = { postId: post.id, postAuthorId: post.authorId, comments, canComment: post.canComment };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-blue-600"
          aria-label={t("comments", { count })}>
          <MessageCircle className="size-5" />{count}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        closeClassName="right-3 top-2.5 grid size-9 place-items-center rounded-full bg-muted opacity-100"
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] max-w-[640px] flex-col gap-0 overflow-hidden rounded-xl bg-card p-0 sm:rounded-xl">
        <DialogTitle className="shrink-0 break-words border-b px-14 py-4 text-center text-base">
          {t("title", { name: author })}
        </DialogTitle>
        <CommentSection {...discussion}>
          <div className="space-y-3 border-b pb-2">
            <PostHeader author={post.author} createdAt={post.createdAt} />
            <PostContent content={post.content} feeling={post.feeling} locationName={post.locationName} />
            <PostImages images={images} panel={photoPanel} />
            {actions}
          </div>
        </CommentSection>
      </DialogContent>
    </Dialog>
  );
}
