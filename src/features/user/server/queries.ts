import "server-only";

import { prisma } from "@/server/db";

export async function getUserById(id: string) {
  try {
    return await prisma.user.findUnique({
      where: { id },
      select: {
        id: true, username: true, email: true, firstName: true, lastName: true, avatarUrl: true, bio: true, createdAt: true, updatedAt: true,
        profile: { select: { currentCity: true, workplace: true } },
        _count: {
          select: {
            followers: true,
            following: true,
            posts: true,
          }
        }
      }
    });
  } catch (error) {
    console.error(error);
  }
}
