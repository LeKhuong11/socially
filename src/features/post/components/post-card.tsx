"use client";

import Image from "next/image";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { useAppContext } from "@/components/providers/auth-provider";
import { deletePost } from "@/features/post/actions";
import { toogleLike } from "@/features/reaction/actions";
import { demoUser } from "@/features/feed/demo-data";
import { CommentSection } from "@/features/comment/components/comment-section";
import type { PostComment, PostView } from "../post.types";
import { PostImages } from "./post-images";
import { PostDialog } from "./post-dialog";
import { PostActions } from "./post-actions";
import { DeleteAlertDialog } from "./delete-alert-dialog";

export default function PostCard({ post, dbUserId, isOwnPost, preview = false }: {
  post: PostView;
  dbUserId: string | null;
  isOwnPost: boolean;
  preview?: boolean;
}) {
  const { user } = useAppContext();
  const t = useTranslations("Post");
  const format = useFormatter();
  const [previewComments, setPreviewComments] = useState(post.comments);
  const [isLiking, setIsLiking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [previewLiked, setPreviewLiked] = useState(false);
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const serverLiked = post.reactions.some((reaction) => reaction.userId === dbUserId);
  const liked = preview ? previewLiked : optimisticLiked ?? serverLiked;
  const count = post._count.reactions + Number(liked) - Number(serverLiked);
  const author = [post.author.firstName, post.author.lastName].filter(Boolean).join(" ") || post.author.username;
  const profileHref = preview ? "/demo/profile" : `/profile/${post.author.username}`;
  const comments = preview ? previewComments : post.comments;

  function addPreviewComment(content: string, parentId?: string) {
    const comment: PostComment = { id: crypto.randomUUID(), author: demoUser, content, createdAt: new Date() };
    setPreviewComments((current) => parentId
      ? current.map((parent) => parent.id === parentId ? { ...parent, replies: [...(parent.replies ?? []), comment] } : parent)
      : [...current, comment]);
  }

  async function handleLike() {
    if (preview) {
      setPreviewLiked((current) => !current);
      return;
    }
    if (isLiking) return;

    setIsLiking(true);
    setOptimisticLiked(!liked);
    try {
      const result = await toogleLike(post.id);
      if (result?.success === false) throw new Error(result.error);
    } catch {
      setOptimisticLiked(liked);
      toast.error(t("likeError"));
    } finally {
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

  return (
    <article id={`post-${post.id}`} className="mb-4 scroll-mt-24">
      <Card className="overflow-hidden rounded-xl shadow-sm">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Link href={profileHref} aria-label={author} className="shrink-0">
              <Image src={post.author.avatarUrl || "/images/avatar-default.jpg"} alt="" width={44} height={44}
                unoptimized={!post.author.avatarUrl?.startsWith("/images/")} className="size-11 rounded-full object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={profileHref} className="break-words font-semibold hover:underline">{author}</Link>
              <p className="text-xs text-muted-foreground">{format.dateTime(post.createdAt, { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>
            {isOwnPost && !preview && <DeleteAlertDialog isDeleting={isDeleting} onDelete={handleDeletePost} />}
          </div>
          {post.content && <p className="whitespace-pre-wrap break-words leading-relaxed">{post.content}</p>}
          <PostImages images={post.media.map(({ media }) => media.url)}
            panel={<CommentSection postId={post.id} comments={comments} onPreviewComment={preview ? addPreviewComment : undefined} />} />
          <PostActions postId={post.id} liked={liked} count={count} canLike={preview || Boolean(user)} pending={isLiking} onLike={handleLike}>
            <PostDialog post={post} comments={comments} onPreviewComment={preview ? addPreviewComment : undefined} />
          </PostActions>
        </CardContent>
      </Card>
    </article>
  );
}
