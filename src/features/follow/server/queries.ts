import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

export function followableUsers(viewerId: string): Prisma.UserWhereInput {
  return {
    id: { not: viewerId },
    deletedAt: null,
    status: { in: ["ACTIVE", "PENDING_VERIFICATION"] },
    blocking: { none: { blockedId: viewerId } },
    blockedBy: { none: { blockerId: viewerId } },
    OR: [
      { setting: null },
      { setting: { whoCanFollow: "PUBLIC" } },
      { setting: { whoCanFollow: "FRIENDS" }, friendships: { some: { friendId: viewerId } } },
    ],
  };
}

export async function getFollowSuggestions() {
  const viewerId = await getDbUserId();
  if (!viewerId) return [];

  return prisma.user.findMany({
    where: { ...followableUsers(viewerId), followers: { none: { followerId: viewerId } } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      username: true,
      avatarUrl: true,
      _count: { select: { followers: true } },
    },
    take: 3,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}
