import "server-only";

import { prisma } from "@/server/db";

export async function getUserById(id: string) {
  try {
    return await prisma.user.findUnique({
      where: { id },
      omit: { password: true },
      include: {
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
