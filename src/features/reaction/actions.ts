"use server";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { revalidatePath } from "next/cache";

export async function toogleLike(postId: string) {
    try {
      const userId = await getDbUserId();
      if (!userId) return;
  
      const like = await prisma.postReaction.findFirst({
        where: {
          postId,
          userId,
        },
      });

      const post = await prisma.post.findUnique({
        where: { id: postId },
        select: { authorId: true },
      });
  
      if (like) {
        await prisma.postReaction.delete({
          where: {
            userId_postId: {
              userId,
              postId,
            },
          },
        });
      } else {
        await prisma.$transaction([
          prisma.postReaction.create({
            data: {
              userId,
              postId,
            },
          }),
          ...(post && post.authorId !== userId
            ? [
                prisma.notification.create({
                  data: {
                    userId: post.authorId,
                    type: "REACTION",
                    creatorId: userId,
                    postId,
                  },
                }),
              ]
            : []),
        ]);
      }
  
      revalidatePath('/');
    } catch (error) {
      console.error("Failed to like post:", error);
      return { success: false, error: "Failed to like post" };
    }
  }
