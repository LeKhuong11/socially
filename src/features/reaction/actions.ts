"use server";

import { Prisma, ReactionType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { visiblePosts } from "@/features/post/server/visibility";
import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";

const reactionInput = z.object({ postId: z.uuid(), type: z.enum(ReactionType).nullable() });
const MAX_ATTEMPTS = 3;

export async function setPostReaction(postId: string, type: ReactionType | null) {
  const input = reactionInput.safeParse({ postId, type });
  const userId = await getDbUserId();
  if (!input.success || !userId) return { success: false };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const saved = await prisma.$transaction(async (tx) => {
        const post = await tx.post.findFirst({
          where: { id: postId, ...visiblePosts(userId) },
          select: { authorId: true },
        });
        if (!post) return false;

        const key = { postId, userId };
        const where = { postId_userId: key };
        const current = await tx.postReaction.findUnique({ where, select: { type: true } });
        if ((current?.type ?? null) === type) return true;

        if (current && type) {
          await tx.postReaction.update({ where, data: { type } });
          return true;
        }

        if (type) {
          await tx.postReaction.create({ data: { ...key, type } });
          if (post.authorId !== userId) {
            await tx.notification.create({
              data: { type: "POST_REACTION", recipientId: post.authorId, actorId: userId, targetId: postId, targetType: "POST" },
            });
          }
        } else {
          await tx.postReaction.delete({ where });
        }

        await tx.post.update({
          where: { id: postId },
          data: { reactionCount: { increment: type ? 1 : -1 } },
        });
        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (saved) revalidatePath("/[locale]", "layout");
      return { success: saved };
    } catch (error) {
      const retryable = error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2034" || error.code === "P2002");
      if (retryable && attempt < MAX_ATTEMPTS) continue;
      console.error("Failed to update post reaction:", error);
      return { success: false };
    }
  }

  return { success: false };
}
