import "server-only";

import { prisma } from "@/server/db";

export async function getPosts() {
    try {
      const posts = await prisma.post.findMany({
        orderBy: {
          createdAt: "desc",
        },
        include: {
          media: { orderBy: { position: "asc" } },
          author: {
            select: {
              id: true,
              firstName: true, lastName: true,
              avatar: true,
              username: true,
            },
          },
          comments: {
            include: {
              author: {
                select: {
                  id: true,
                  username: true,
                  avatar: true,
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
