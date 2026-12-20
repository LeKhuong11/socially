"use server";
import { visiblePosts } from "@/features/post/server/visibility";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { revalidatePath } from "next/cache";

export async function createComment(postId: string, content: string) {
    try {
      const userId = await getDbUserId();
  
      if (!userId || typeof postId !== "string" || !postId ||
        typeof content !== "string" || !content.trim()) {
        return { success: false, error: "Failed to create comment" };
      }
  
      const post = await prisma.post.findFirst({
        where: { id: postId, ...visiblePosts(userId) },
        select: { authorId: true },
      });
  
      if (!post) throw new Error("Post not found");
  
      // Create comment and notification in a transaction
      const [comment] = await prisma.$transaction(async (tx) => {
        // Create comment first
        const newComment = await tx.comment.create({
          data: {
            content: content.trim(),
            authorId: userId,
            postId,
          },
        });
  
        // Create notification if commenting on someone else's post
        if (post.authorId !== userId) {
          await tx.notification.create({
            data: {
              type: "POST_COMMENT",
              recipientId: post.authorId,
              actorId: userId,
              targetId: postId, targetType: "POST",
              data: { commentId: newComment.id },
            },
          });
        }
  
        await tx.post.update({ where: { id: postId }, data: { commentCount: { increment: 1 } } });
        return [newComment];
      });
  
      revalidatePath("/[locale]", "layout");
      return { success: true, comment };
    } catch (error) {
      console.error("Failed to create comment:", error);
      return { success: false, error: "Failed to create comment" };
    }
  }
