import "server-only";
import { visiblePosts } from "@/features/post/server/visibility";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

export async function getProfileByUsername(username: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { username: username },
        select: {
          id: true,
          firstName: true, lastName: true,
          username: true,
          bio: true,
          avatarUrl: true,
          profile: { select: { currentCity: true, workplace: true } },
          createdAt: true,
          _count: {
            select: {
              followers: true,
              following: true,
              posts: true,
            },
          },
        },
      });
  
      return user;
    } catch (error) {
      console.error("Error fetching profile:", error);
      throw new Error("Failed to fetch profile");
    }
}

export async function getPostsByUserId(userId: string) {
    try {
        const posts = await prisma.post.findMany({
            where: {
                ...visiblePosts(await getDbUserId()),
                authorId: userId,
            },
            include: {
                media: { include: { media: true }, orderBy: { position: "asc" } },
                author: {
                        select: {
                        id: true,
                        firstName: true, lastName: true,
                        username: true,
                        avatarUrl: true,
                        },
                },
                comments: {
                    include: {
                author: {
                            select: {
                                id: true,
                                firstName: true, lastName: true,
                                username: true,
                                avatarUrl: true,
                            },
                        },
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                },
                reactions: {
                    select: {
                        userId: true,
                    },
                },
                _count: {
                    select: {
                        reactions: true,
                        comments: true,
                    },
                },
                },
                orderBy: {
                    createdAt: "desc",
                },
            }
        );
  
        return posts;
    } catch (error) {
      console.error("Error fetching user posts:", error);
      throw new Error("Failed to fetch user posts");
    }
}

export async function getUserLikedPosts(userId: string) {
    try {
        const likedPosts = await prisma.post.findMany({
            where: {
                ...visiblePosts(await getDbUserId()),
                reactions: {
                    some: {
                        userId,
                    },
                },
            },
            include: {
                media: { include: { media: true }, orderBy: { position: "asc" } },
                author: {
                    select: {
                        id: true,
                        firstName: true, lastName: true,
                        username: true,
                        avatarUrl: true,
                    },
                },
                comments: {
                    include: {
                author: {
                        select: {
                            id: true,
                            firstName: true, lastName: true,
                            username: true,
                            avatarUrl: true,
                        },
                    },
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                },
                reactions: {
                    select: {
                        userId: true,
                    },
                },
                _count: {
                    select: {
                        reactions: true,
                        comments: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });
  
        return likedPosts;
    } catch (error) {
        console.error("Error fetching liked posts:", error);
        throw new Error("Failed to fetch liked posts");
    }
}

export async function isFollowing(userId: string) {
    try {
        const currentUserId = await getDbUserId();
        if (!currentUserId) return false;
    
        const follow = await prisma.follow.findUnique({
            where: {
            followerId_followingId: {
                followerId: currentUserId,
                followingId: userId,
            },
            },
        });
    
        return !!follow;
    } catch (error) {
        console.error("Error checking follow status:", error);
        return false;
    }
}
