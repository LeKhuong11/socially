"use server"

import { getNotifications as queryNotifications } from "./server/queries";
import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";

export async function getNotifications() {
    return queryNotifications();
}

export async function markNotificationsAsRead(notificationIds: string[]) {
    try {
      const recipientId = await getDbUserId();
      if (!recipientId) return { success: false };
      await prisma.notification.updateMany({
        where: {
            recipientId, readAt: null,
            id: {
                in: notificationIds,
            },
        },
        data: {
            readAt: new Date(),
        },
      });
  
        return { success: true };
    } catch (error) {
        console.error("Error marking notifications as read:", error);
        return { success: false };
    }
}
