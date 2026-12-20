"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { useAppContext } from "@/components/providers/auth-provider";
import { deletePost } from "@/features/post/actions";
import { toogleLike } from "@/features/reaction/actions";
import { CommentSection } from "@/features/comment/components/comment-section";
import type { PostComment, PostView } from "../post.types";
import { PostImages } from "./post-images";
import { PostDialog } from "./post-dialog";
import { PostActions } from "./post-actions";
import { PostHeader } from "./post-header";
import { DeleteAlertDialog } from "./delete-alert-dialog";

export default function PostCard({ post, dbUserId, isOwnPost }: {
  post: PostView;
  dbUserId: string | null;
  isOwnPost: boolean;
}) {
  const { user } = useAppContext();
  const t = useTranslations("Post");
  const [isLiking, setIsLiking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const serverLiked = post.reactions.some((reaction) => reaction.userId === dbUserId);
  const liked = optimisticLiked ?? serverLiked;
  const count = post._count.reactions + Number(liked) - Number(serverLiked);
  const comments = post.comments.filter(({ parentId }) => !parentId).map((comment): PostComment => ({
    ...comment,
    replies: post.comments.filter(({ parentId }) => parentId === comment.id),
  }));

  async function handleLike() {
    if (isLiking) return;

    setIsLiking(true);
    setOptimisticLiked(!liked);
    try {
      const result = await toogleLike(post.id);
      if (result?.success === false) throw new Error(result.error);
    } catch {
      toast.error(t("likeError"));
    } finally {
      setOptimisticLiked(null);
      setIsLiking(false);
    }
  }

  async function handleDeletePost() {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      const result = await deletePost(post.id);
      if (!result.success) throw new Error(result.error);
      toast.success(t("deleted"));
    } catch {
      toast.error(t("deleteError"));
    } finally {
      setIsDeleting(false);
    }
  }

  const actions = { postId: post.id, liked, count, canLike: Boolean(user), canShare: post.allowShare, pending: isLiking, onLike: handleLike };

  return (
    <article id={`post-${post.id}`} className="mb-4 scroll-mt-24">
      <Card className="overflow-hidden rounded-xl shadow-sm">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <PostHeader author={post.author} createdAt={post.createdAt}>
            {isOwnPost && <DeleteAlertDialog isDeleting={isDeleting} onDelete={handleDeletePost} />}
          </PostHeader>
          {post.content && <p className="whitespace-pre-wrap break-words leading-relaxed">{post.content}</p>}
          <PostImages images={post.media.map(({ media }) => media.url)}
            panel={<CommentSection postId={post.id} comments={comments} canComment={post.canComment} />} />
          <PostActions {...actions}>
            <PostDialog post={post} comments={comments} actions={
              <PostActions {...actions}>
                <span className="text-xs text-muted-foreground">{t("comments", { count: post._count.comments })}</span>
              </PostActions>
            } />
          </PostActions>
        </CardContent>
      </Card>
    </article>
  );
}
