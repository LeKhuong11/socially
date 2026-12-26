import "server-only";

import { visiblePosts } from "@/features/post/server/visibility";
import { realtimeEvents } from "@/lib/realtime-events";
import { prisma } from "@/server/db";
import { publishUserEvent } from "@/server/realtime";

export async function insertComment(
  userId: string,
  { postId, content, parentId }: { postId: string; content: string; parentId?: string },
) {
  const saved = await prisma.$transaction(async (tx) => {
    const post = await tx.post.findFirst({
      where: {
        id: postId,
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
    if (parentId) {
      const parent = await tx.comment.findFirst({
        where: { id: parentId, postId: post.id, parentId: null, deletedAt: null, isHidden: false },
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
      data: { postId: post.id, authorId: userId, content, parentId },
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

    return { comment, recipientId };
  });
  if (!saved) return null;
  if (saved.recipientId !== userId) {
    await publishUserEvent([saved.recipientId], realtimeEvents.notificationCreated);
  }
  return saved.comment;
}
