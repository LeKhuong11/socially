import "server-only";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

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
