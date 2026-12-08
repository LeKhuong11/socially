"use server"

import { getNotifications as queryNotifications } from "./server/queries";
import { prisma } from "@/server/db";

export async function getNotifications() {
    return queryNotifications();
}

export async function markNotificationsAsRead(notificationIds: string[]) {
    try {
      await prisma.notification.updateMany({
        where: {
            id: {
                in: notificationIds,
            },
        },
        data: {
            read: true,
        },
      });
  
        return { success: true };
    } catch (error) {
        console.error("Error marking notifications as read:", error);
        return { success: false };
    }
}
