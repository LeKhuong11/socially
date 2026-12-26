"use server";
import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { followableUsers } from "./server/queries";
import { publishUserEvent } from "@/server/realtime";
import { realtimeEvents } from "@/lib/realtime-events";

export async function toggleFollow(targetUserId: string) {

  try {
    const userId = await getDbUserId();

    if (!userId) return;

    if (userId === targetUserId) throw new Error("You cannot follow yourself");

    const existingFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: userId,
          followingId: targetUserId,
        },
      },
    });

    const change = existingFollow ? -1 : 1;
    if (!existingFollow) {
      const target = await prisma.user.findFirst({
        where: { AND: [{ id: targetUserId }, followableUsers(userId)] },
        select: { id: true },
      });
      if (!target) return { success: false, error: "Follow is not allowed" };
    }
    const counts = [
      prisma.user.update({ where: { id: userId }, data: { followingCount: { increment: change } } }),
      prisma.user.update({ where: { id: targetUserId }, data: { followerCount: { increment: change } } }),
    ];
    if (existingFollow) {
      // unfollow
      await prisma.$transaction([...counts, prisma.follow.delete({
        where: {
          followerId_followingId: {
            followerId: userId,
            followingId: targetUserId,
          },
        },
      })]);
    } else {
      // follow
      await prisma.$transaction([
        ...counts,
        prisma.follow.create({
          data: {
            followerId: userId,
            followingId: targetUserId,
          },
        }),

        prisma.notification.create({
          data: {
            type: "NEW_FOLLOWER",
            recipientId: targetUserId, // user being followed
            actorId: userId, // user following
          },
        }),
      ]);
      await publishUserEvent([targetUserId], realtimeEvents.notificationCreated);
    }

    revalidatePath("/[locale]", "layout");
    return { success: true };
  } catch (error) {
    console.log("Error in toggleFollow", error);
    return { success: false, error: "Error toggling follow" };
  }
}
