"use client"

import { PostImages } from "./post-images";
import { PostDialog } from "./post-dialog";
import { deletePost } from "@/features/post/actions";
import type { getPosts } from "@/features/post/server/queries";
import { toogleLike } from "@/features/reaction/actions";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { formatRelative, subDays } from "date-fns";
import { vi, enUS } from "date-fns/locale";
import { DeleteAlertDialog } from "@/features/post/components/delete-alert-dialog";
import { Button } from "@/components/ui/button";
import { HeartIcon } from "lucide-react";
import { useLocale } from "next-intl";
import { useAppContext } from "@/components/providers/auth-provider";
import SignInModal from "@/features/auth/components/signin-modal";

type Posts = Awaited<ReturnType<typeof getPosts>>;
type Post = Posts[number];

function PostCard({ post, dbUserId, isOwnPost }: { post: Post; dbUserId: string | null, isOwnPost: boolean }) {
    const { user } = useAppContext();
    const [ isLiking, setIsLiking ] = useState(false);
    const [ isDeleting, setIsDeleting ] = useState(false);
    const [ hasLiked, setHasLiked ] = useState(false);
    const [ optimisticLikes, setOptimisticLikes ] = useState(post._count.reactions);

    const locale = useLocale();

    useEffect(() => {
      if (dbUserId !== null) {
        const isLiked = post.reactions.some(like => like.userId === dbUserId);
        setHasLiked(isLiked);
      }
    }, [])

    const handleLike = async () => {
        if (isLiking) return;
        
        try {
          setIsLiking(true);
          setHasLiked(prev => !prev);
          setOptimisticLikes((prev) => prev + (hasLiked ? -1 : 1));

          await toogleLike(post.id);
        } catch (error) {
            console.error("Failed to like post:", error);
            setOptimisticLikes(post._count.reactions);
            setHasLiked(post.reactions.some((like) => like.userId === dbUserId));
        } finally {
            setIsLiking(false);
        }
    }

    const handleDeletePost = async () => {
      if (isDeleting) return;
    try {
      setIsDeleting(true);
      const result = await deletePost(post.id);
      if (result.success) toast.success("Post deleted successfully");
      else throw new Error(result.error);
    } catch {
      toast.error("Failed to delete post");
    } finally {
      setIsDeleting(false);
    }
    }
    
  return (
    <div className="mb-4">
      <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-6">
        <div className="space-y-4">
          <div className="flex space-x-3 sm:space-x-4">
            <Link href={`/profile/${post.author.username}`}>
              <Avatar className="size-8 sm:w-10 sm:h-10">
                <AvatarImage src={post.author.avatarUrl || '/images/avatar-default.jpg'} />
              </Avatar>
            </Link>

            {/* POST HEADER & TEXT CONTENT */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between">
                <div className="sm:flex-row sm:items-center sm:space-x-2 truncate">
                  <Link
                    href={`/profile/${post.author.username}`}
                    className="font-semibold truncate"
                  >
                    {[post.author.firstName, post.author.lastName].filter(Boolean).join(" ") || post.author.username}
                  </Link>
                  <div style={{ margin: 0 }} className="text-xs text-muted-foreground">
                    <span>{formatRelative(subDays(new Date(post.createdAt), 3), new Date(), { locale: locale === 'vi' ? vi : enUS })}</span>
                  </div>
                </div>
                {/* Check if current user is the post author */}
                {isOwnPost && (
                  <DeleteAlertDialog isDeleting={isDeleting} onDelete={handleDeletePost} />
                )}
              </div>
              <p className="mt-2 text-sm text-foreground break-words">{post.content}</p>
            </div>
          </div>

          <PostImages images={post.media.map(({ media }) => media.url)} />

          {/* LIKE & COMMENT BUTTONS */}
          <div className="flex items-center pt-2 space-x-4">
            {user ? (
              <Button
                variant="ghost"
                size="sm"
                className={`text-muted-foreground gap-2 ${ hasLiked ? "text-red-500 hover:text-red-600" : "hover:text-red-500" }`}
                onClick={handleLike}
              >
                {hasLiked ? (
                  <HeartIcon className="size-5 fill-current" />
                ) : (
                  <HeartIcon className="size-5" />
                )}
                <span>{optimisticLikes}</span>
              </Button>
            ) : (
              <SignInModal>
                <Button variant="ghost" size="sm" className="text-muted-foreground gap-2">
                  <HeartIcon className="size-5" />
                  <span>{optimisticLikes}</span>
                </Button>
              </SignInModal>
            )}

            <PostDialog post={post} />
          </div>
        </div>
      </CardContent>
    </Card>
    </div>
  )
}

export default PostCard
