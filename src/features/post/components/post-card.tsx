"use client";

import { useState } from "react";
import type { ReactionType } from "@prisma/client";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { useAppContext } from "@/components/providers/auth-provider";
import { setPostReaction } from "@/features/reaction/actions";
import { CommentSection } from "@/features/comment/components/comment-section";
import type { PostComment, PostView } from "../post.types";
import { PostImages } from "./post-images";
import { PostDialog } from "./post-dialog";
import { PostActions } from "./post-actions";
import { PostHeader } from "./post-header";
import { PostContent } from "./post-content";
import { PostMenu } from "./post-menu";

export default function PostCard({ post, dbUserId, isOwnPost }: {
  post: PostView;
  dbUserId: string | null;
  isOwnPost: boolean;
}) {
  const { user } = useAppContext();
  const t = useTranslations("Post");
  const [pending, setPending] = useState(false);
  const [reactionUpdate, setReactionUpdate] = useState<{
    userId: string | null;
    previous: ReactionType | null;
    selected: ReactionType | null;
  } | null>(null);
  const serverReaction = post.reactions.find(({ userId }) => userId === dbUserId)?.type ?? null;
  const hasLocalReaction = reactionUpdate &&
    reactionUpdate.userId === dbUserId && reactionUpdate.previous === serverReaction;
  if (reactionUpdate && !hasLocalReaction) setReactionUpdate(null);
  const reaction = hasLocalReaction ? reactionUpdate.selected : serverReaction;
  const totalReactions = post._count.reactions;
  const count = totalReactions === null ? null : totalReactions + Number(Boolean(reaction)) - Number(Boolean(serverReaction));
  const comments = post.comments.filter(({ parentId }) => !parentId).map((comment): PostComment => ({
    ...comment,
    replies: post.comments.filter(({ parentId }) => parentId === comment.id),
  }));

  async function handleReaction(type: ReactionType | null) {
    if (pending) return;

    setReactionUpdate({ userId: dbUserId, previous: serverReaction, selected: type });
    setPending(true);
    try {
      const result = await setPostReaction(post.id, type);
      if (!result.success) throw new Error();
    } catch {
      setReactionUpdate(null);
      toast.error(t("reactionError"));
    } finally {
      setPending(false);
    }
  }

  const actions = { postId: post.id, reaction, count, canReact: Boolean(user), canShare: post.allowShare, pending, onReact: handleReaction };
  const summaryActions = (
    <PostActions {...actions}>
      <span className="text-xs text-muted-foreground">{t("comments", { count: post._count.comments })}</span>
    </PostActions>
  );
  const photoDiscussion = (
    <CommentSection postId={post.id} postAuthorId={post.authorId} comments={comments} canComment={post.canComment}>
      <div className="space-y-3 border-b pb-2">
        <PostHeader author={post.author} createdAt={post.createdAt} />
        <PostContent content={post.content} feeling={post.feeling} locationName={post.locationName} />
        {summaryActions}
      </div>
    </CommentSection>
  );

  return (
    <article id={`post-${post.id}`} className="mb-4 scroll-mt-24">
      <Card className="overflow-hidden rounded-xl shadow-sm">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <PostHeader author={post.author} createdAt={post.createdAt}>
            <PostMenu post={post} signedIn={Boolean(user)} isOwnPost={isOwnPost} />
          </PostHeader>
          <PostContent content={post.content} feeling={post.feeling} locationName={post.locationName} />
          <PostImages images={post.media.map(({ media }) => media.url)}
            panel={photoDiscussion} />
          <PostActions {...actions}>
            <PostDialog post={post} comments={comments} actions={summaryActions} photoPanel={photoDiscussion} />
          </PostActions>
        </CardContent>
      </Card>
    </article>
  );
}
