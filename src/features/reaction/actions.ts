"use server";
import { visiblePosts } from "@/features/post/server/visibility";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { revalidatePath } from "next/cache";

export async function toogleLike(postId: string) {
    try {
      const userId = await getDbUserId();
      if (!userId) return { success: false, error: "Not signed in" };
  
      const like = await prisma.postReaction.findFirst({
        where: {
          postId,
          userId,
        },
      });

      const post = await prisma.post.findFirst({
        where: { id: postId, ...visiblePosts(userId) },
        select: { authorId: true },
      });
  
      if (!post) return { success: false, error: "Post not found" };
      if (like) {
        await prisma.$transaction([prisma.postReaction.delete({
          where: {
            postId_userId: {
              userId,
              postId,
            },
          },
        }), prisma.post.update({where: {id: postId}, data: {reactionCount: {decrement: 1}}})]);
      } else {
        await prisma.$transaction([
          prisma.post.update({where: {id: postId}, data: {reactionCount: {increment: 1}}}),
          prisma.postReaction.create({
            data: {
              type: "LIKE",
              userId,
              postId,
            },
          }),
          ...(post && post.authorId !== userId
            ? [
                prisma.notification.create({
                  data: {
                    recipientId: post.authorId,
                    type: "POST_REACTION",
                    actorId: userId,
                    targetId: postId, targetType: "POST",
                  },
                }),
              ]
            : []),
        ]);
      }
  
      revalidatePath("/[locale]", "layout");
      return { success: true };
    } catch (error) {
      console.error("Failed to like post:", error);
      return { success: false, error: "Failed to like post" };
    }
  }
