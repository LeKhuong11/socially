"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { visiblePosts } from "@/features/post/server/visibility";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

const commentInput = z.object({
  postId: z.uuid(),
  content: z.string().trim().min(1).max(4000),
  parentId: z.uuid().optional(),
});

export async function createComment(postId: string, content: string, parentId?: string) {
  const input = commentInput.safeParse({ postId, content, parentId });
  const userId = await getDbUserId();
  if (!input.success || !userId) return { success: false, error: "Failed to create comment" };

  try {
    const comment = await prisma.$transaction(async (tx) => {
      const post = await tx.post.findFirst({
        where: {
          id: input.data.postId,
          AND: [
            visiblePosts(userId),
            { OR: [
              { commentPermission: "EVERYONE" },
              { commentPermission: "FRIENDS", OR: [
                { authorId: userId },
                { author: { friendships: { some: { friendId: userId } } } },
              ] },
            ] },
          ],
        },
        select: { id: true, authorId: true },
      });
      if (!post) return null;

      let recipientId = post.authorId;
      if (input.data.parentId) {
        const parent = await tx.comment.findFirst({
          where: { id: input.data.parentId, postId: post.id, parentId: null, deletedAt: null, isHidden: false },
          select: { id: true, authorId: true },
        });
        if (!parent) return null;

        const updated = await tx.comment.updateMany({
          where: { id: parent.id, deletedAt: null, isHidden: false },
          data: { replyCount: { increment: 1 } },
        });
        if (!updated.count) return null;
        recipientId = parent.authorId;
      }

      const comment = await tx.comment.create({
        data: { postId: post.id, authorId: userId, content: input.data.content, parentId: input.data.parentId },
      });
      await tx.post.update({ where: { id: post.id }, data: { commentCount: { increment: 1 } } });

      if (recipientId !== userId) {
        await tx.notification.create({
          data: {
            type: "POST_COMMENT",
            recipientId,
            actorId: userId,
            targetId: post.id,
            targetType: "POST",
            data: { commentId: comment.id },
          },
        });
      }

      return comment;
    });

    if (!comment) return { success: false, error: "Failed to create comment" };
    revalidatePath("/[locale]", "layout");
    return { success: true, comment };
  } catch (error) {
    console.error("Failed to create comment:", error);
    return { success: false, error: "Failed to create comment" };
  }
}
