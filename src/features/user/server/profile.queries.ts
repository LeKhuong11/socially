import "server-only";

import { findVisiblePosts } from "@/features/post/server/queries";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

export function getProfileByUsername(username: string) {
  return prisma.user.findFirst({
    where: { username, deletedAt: null },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      username: true,
      bio: true,
      avatarUrl: true,
      coverUrl: true,
      profile: { select: { currentCity: true, workplace: true, school: true, hometown: true } },
      createdAt: true,
      _count: { select: { followers: true, following: true } },
    },
  });
}

export function getPostsByUserId(userId: string) {
  return findVisiblePosts({ authorId: userId }, true);
}

export function getUserLikedPosts(userId: string) {
  return findVisiblePosts({ reactions: { some: { userId } } });
}

export async function isFollowing(userId: string) {
  const followerId = await getDbUserId();
  if (!followerId) return false;

  const follow = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId, followingId: userId } },
    select: { followerId: true },
  });

  return Boolean(follow);
}
