import "server-only";

import type { Prisma } from "@prisma/client";

export async function getFriendRelationship(db: Prisma.TransactionClient, viewerId: string, otherId: string) {
  const [other, friendship, requests] = await Promise.all([
    db.user.findFirst({
      where: {
        id: otherId, deletedAt: null,
        blocking: { none: { blockedId: viewerId } },
        blockedBy: { none: { blockerId: viewerId } },
      },
      select: { setting: { select: { whoCanSendFriendRequest: true } } },
    }),
    db.friendship.findUnique({ where: { userId_friendId: { userId: viewerId, friendId: otherId } } }),
    db.friendRequest.findMany({
      where: {
        status: "PENDING",
        OR: [{ senderId: viewerId, receiverId: otherId }, { senderId: otherId, receiverId: viewerId }],
      },
    }),
  ]);

  if (!other) return null;

  const permission = other.setting?.whoCanSendFriendRequest ?? "EVERYONE";
  const canSend = permission === "EVERYONE" || (permission === "FRIENDS_OF_FRIENDS" &&
    Boolean(await db.friendship.findFirst({
      where: {
        userId: viewerId,
        friend: { deletedAt: null, friendOf: { some: { userId: otherId } } },
      },
      select: { friendId: true },
    })));

  return {
    isFriend: Boolean(friendship),
    canSend,
    incoming: requests.find((request) => request.senderId === otherId),
    outgoing: requests.find((request) => request.senderId === viewerId),
  };
}
