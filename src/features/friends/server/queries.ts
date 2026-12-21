import "server-only";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { getFriendRelationship } from "./relationship";

export async function getFriendStatus(otherId: string) {
  const viewerId = await getDbUserId();
  if (!viewerId || viewerId === otherId) return null;

  const relationship = await getFriendRelationship(prisma, viewerId, otherId);
  if (!relationship) return null;
  if (relationship.isFriend) return "friends";
  if (relationship.incoming) return "incoming";
  if (relationship.outgoing) return "outgoing";
  return relationship.canSend ? "available" : null;
}

export async function getPendingFriendRequests(direction: "incoming" | "outgoing", take?: number) {
  const viewerId = await getDbUserId();
  if (!viewerId) return [];

  const person = { id: true, username: true, firstName: true, lastName: true, avatarUrl: true } as const;
  const visible = {
    deletedAt: null,
    blocking: { none: { blockedId: viewerId } },
    blockedBy: { none: { blockerId: viewerId } },
  };
  const requests = await prisma.friendRequest.findMany({
    where: {
      status: "PENDING",
      ...(direction === "incoming" ? { receiverId: viewerId, sender: visible } : { senderId: viewerId, receiver: visible }),
    },
    select: { id: true, sender: { select: person }, receiver: { select: person } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });

  return Promise.all(requests.map(async ({ id, sender, receiver }) => {
    const person = direction === "incoming" ? sender : receiver;
    const mutualCount = await prisma.friendship.count({
      where: {
        userId: viewerId,
        friend: { ...visible, friendOf: { some: { userId: person.id } } },
      },
    });

    return { id, person, mutualCount };
  }));
}

export async function getVisibleFriends(userId: string) {
  const viewerId = await getDbUserId();
  const owner = await prisma.user.findFirst({
    where: {
      id: userId,
      deletedAt: null,
      ...(viewerId && {
        blocking: { none: { blockedId: viewerId } },
        blockedBy: { none: { blockerId: viewerId } },
      }),
    },
    select: {
      setting: { select: { whoCanSeeFriendList: true } },
      friendships: {
        where: { friendId: viewerId ?? userId },
        select: { friendId: true },
      },
    },
  });

  const visibility = owner?.setting?.whoCanSeeFriendList ?? "FRIENDS";
  if (!owner || (viewerId !== userId && visibility !== "PUBLIC" &&
    (visibility !== "FRIENDS" || !owner.friendships.length))) return null;

  return prisma.friendship.findMany({
    where: {
      userId,
      friend: {
        deletedAt: null,
        ...(viewerId && {
          blocking: { none: { blockedId: viewerId } },
          blockedBy: { none: { blockerId: viewerId } },
        }),
      },
    },
    select: { friend: { select: { id: true, username: true, firstName: true, lastName: true, avatarUrl: true } } },
    orderBy: [{ createdAt: "desc" }, { friendId: "asc" }],
  });
}
