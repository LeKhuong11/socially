import "server-only";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

export async function getRandomUsers() {
  try {
    const userId = await getDbUserId();
    if (!userId) throw new Error("User ID is null");

    const randomUser = await prisma.user.findMany({
      where: {
        AND: [
          {
            NOT: {
              id: userId as string
            }
          },
          {
            NOT: {
              followers: {
                some: {
                  followerId: userId as string
                }
              }
            }
          },
        ]
      },
      select: {
        id: true,
        firstName: true, lastName: true,
        username: true,
        avatarUrl: true,
        _count: {
          select: {
            followers: true,
            following: true,
            posts: true,
          }
        }
      },
      take: 3,
    })

    return randomUser;
  } catch (error) {
    console.error(error);
    return [];
  }
}
