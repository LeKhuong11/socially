import "server-only";

import { Prisma, type ReactionType } from "@prisma/client";
import { visiblePosts } from "@/features/post/server/visibility";
import { prisma } from "@/server/db";

export function savePostReaction(userId: string, postId: string, type: ReactionType | null) {
  return prisma.$transaction(async (tx) => {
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
}
