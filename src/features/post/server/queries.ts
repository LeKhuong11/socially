import "server-only";
import { visiblePosts } from "@/features/post/server/visibility";

import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";

export async function getPosts() {
    try {
      const posts = await prisma.post.findMany({
        where: visiblePosts(await getDbUserId()),
        orderBy: {
          createdAt: "desc",
        },
        include: {
          media: { include: { media: true }, orderBy: { position: "asc" } },
          author: {
            select: {
              id: true,
              firstName: true, lastName: true,
              avatarUrl: true,
              username: true,
            },
          },
          comments: {
            include: {
              author: {
                select: {
                  id: true,
                  username: true,
                  avatarUrl: true,
                  firstName: true, lastName: true,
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
      });
  
      return posts;
    } catch (error) {
      console.log("Error in getPosts", error);
      throw new Error("Failed to fetch posts");
    }
  }
