import "server-only";

import { Prisma, type ReactionType } from "@prisma/client";
import { visiblePosts } from "@/features/post/server/visibility";
import { realtimeEvents } from "@/lib/realtime-events";
import { prisma } from "@/server/db";
import { publishUserEvent } from "@/server/realtime";

export async function savePostReaction(userId: string, postId: string, type: ReactionType | null) {
  const saved = await prisma.$transaction(async (tx) => {
    const post = await tx.post.findFirst({
      where: { id: postId, ...visiblePosts(userId) },
      select: { authorId: true },
    });
    if (!post) return null;

    const key = { postId, userId };
    const where = { postId_userId: key };
    const current = await tx.postReaction.findUnique({ where, select: { type: true } });
    if ((current?.type ?? null) === type) return { recipientId: null };

    if (current && type) {
      await tx.postReaction.update({ where, data: { type } });
      return { recipientId: null };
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
    return { recipientId: type && post.authorId !== userId ? post.authorId : null };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  if (saved?.recipientId) await publishUserEvent([saved.recipientId], realtimeEvents.notificationCreated);
  return saved !== null;
}
