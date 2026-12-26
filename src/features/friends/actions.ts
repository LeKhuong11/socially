"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { realtimeEvents } from "@/lib/realtime-events";
import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";
import { publishUserEvent } from "@/server/realtime";
import { getFriendRelationship } from "./server/relationship";

const inputSchema = z.object({
  otherId: z.uuid(),
  action: z.enum(["send", "accept", "reject", "cancel", "remove"]),
});

export async function changeFriendship(otherId: string, action: z.infer<typeof inputSchema>["action"]) {
  const input = inputSchema.safeParse({ otherId, action });
  const viewerId = await getDbUserId();

  if (!input.success || !viewerId || viewerId === otherId) return false;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const changed = await prisma.$transaction(async (tx) => {
        const relationship = await getFriendRelationship(tx, viewerId, otherId);
        if (!relationship) return false;

        const { isFriend, canSend, incoming, outgoing } = relationship;
        const pair = { senderId: viewerId, receiverId: otherId };
        const edges = [{ userId: viewerId, friendId: otherId }, { userId: otherId, friendId: viewerId }];

        if (action === "send") {
          if (isFriend || incoming || outgoing || !canSend) return false;

          await tx.friendRequest.upsert({
            where: { senderId_receiverId: pair },
            create: pair,
            update: { status: "PENDING", respondedAt: null, createdAt: new Date() },
          });
          await tx.notification.create({
            data: { recipientId: otherId, actorId: viewerId, type: "FRIEND_REQUEST", targetType: "USER", targetId: viewerId },
          });
          return true;
        }

        if (action === "remove") {
          if (!isFriend) return false;
          await tx.friendship.deleteMany({ where: { OR: edges } });
          return true;
        }

        const request = action === "cancel" ? outgoing : incoming;
        if (!request) return false;

        const status = action === "accept" ? "ACCEPTED" : action === "reject" ? "REJECTED" : "CANCELED";
        await tx.friendRequest.update({ where: { id: request.id }, data: { status, respondedAt: new Date() } });

        if (action === "accept") {
          await tx.friendship.createMany({ data: edges, skipDuplicates: true });
          await tx.notification.create({
            data: { recipientId: otherId, actorId: viewerId, type: "FRIEND_ACCEPT", targetType: "USER", targetId: viewerId },
          });
        }

        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (changed) {
        revalidatePath("/[locale]", "layout");
        await Promise.all([
          publishUserEvent([viewerId, otherId], realtimeEvents.friendsChanged),
          ...(action === "send" || action === "accept"
            ? [publishUserEvent([otherId], realtimeEvents.notificationCreated)]
            : []),
        ]);
      }
      return changed;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < 2) continue;
      console.error("Failed to update friendship", error);
      return false;
    }
  }

  return false;
}
