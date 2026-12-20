import "server-only";

import type { Prisma } from "@prisma/client";

export function visiblePosts(viewerId?: string | null): Prisma.PostWhereInput {
  const friends = { author: { friendships: { some: { friendId: viewerId ?? undefined } } } };
  return {
    deletedAt: null,
    status: "PUBLISHED",
    groupId: null,
    OR: [
      { visibility: "PUBLIC" },
      ...(viewerId ? [
        { authorId: viewerId },
        { visibility: "FRIENDS" as const, ...friends },
        { visibility: "FRIENDS_EXCEPT" as const, ...friends, audiences: { none: { userId: viewerId, mode: "EXCLUDE" as const } } },
        { visibility: "SPECIFIC_FRIENDS" as const, ...friends, audiences: { some: { userId: viewerId, mode: "INCLUDE" as const } } },
      ] : []),
    ],
  };
}
