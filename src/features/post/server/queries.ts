import "server-only";

import type { Prisma } from "@prisma/client";
import { visiblePosts } from "@/features/post/server/visibility";
import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";

const visibleComments = {
  deletedAt: null,
  isHidden: false,
  OR: [
    { parentId: null },
    { parent: { is: { parentId: null, deletedAt: null, isHidden: false } } },
  ],
} satisfies Prisma.CommentWhereInput;

const person = { id: true, firstName: true, lastName: true, avatarUrl: true, username: true } as const;

export async function findVisiblePosts(where: Prisma.PostWhereInput = {}, pinnedFirst = false) {
  const viewerId = await getDbUserId();
  const posts = await prisma.post.findMany({
    where: { AND: [visiblePosts(viewerId), where] },
    orderBy: [...(pinnedFirst ? [{ isPinned: "desc" as const }] : []), { createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      authorId: true,
      createdAt: true,
      content: true,
      feeling: true,
      locationName: true,
      visibility: true,
      isPinned: true,
      allowShare: true,
      hideReactionCount: true,
      commentPermission: true,
      audiences: { select: { userId: true } },
      savedBy: { where: viewerId ? { userId: viewerId } : { userId: { in: [] } }, select: { userId: true } },
      author: {
        select: {
          ...person,
          friendships: { where: viewerId ? { friendId: viewerId } : { friendId: { in: [] } }, select: { friendId: true } },
        },
      },
      media: {
        where: { media: { type: "IMAGE", deletedAt: null } },
        select: { media: { select: { url: true } } },
        orderBy: { position: "asc" },
      },
      comments: {
        where: visibleComments,
        select: { id: true, parentId: true, content: true, createdAt: true, author: { select: person } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
      reactions: {
        where: viewerId ? { userId: viewerId } : { userId: { in: [] } },
        select: { userId: true, type: true },
      },
      _count: { select: { reactions: true, comments: { where: visibleComments } } },
    },
  });

  return posts.map(({ author: { friendships, ...author }, audiences, savedBy, ...post }) => ({
    ...post,
    author,
    audienceIds: post.authorId === viewerId ? audiences.map(({ userId }) => userId) : [],
    isSaved: savedBy.length > 0,
    _count: {
      ...post._count,
      reactions: post.hideReactionCount && post.authorId !== viewerId ? null : post._count.reactions,
    },
    canComment: post.commentPermission === "EVERYONE" || (
      post.commentPermission === "FRIENDS" && (post.authorId === viewerId || friendships.length > 0)
    ),
  }));
}

export async function getPosts(query?: string, saved = false) {
  const viewerId = await getDbUserId();
  if (saved && !viewerId) return [];
  return findVisiblePosts({
    ...(query && { content: { contains: query, mode: "insensitive" } }),
    ...(viewerId && (saved ? { savedBy: { some: { userId: viewerId } } } : { hiddenBy: { none: { userId: viewerId } } })),
  });
}
