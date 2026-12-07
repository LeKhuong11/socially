"use server"

import { prisma } from "@/lib/prisma";
import { getDbUserId } from "./user.action";

export async function getNotifications() {
    try {
        const userId = await getDbUserId();
        if (!userId) return [];
    
        const notifications = await prisma.notification.findMany({
            where: {
                userId,
            },
            include: {
                creator: {
                    select: {
                        id: true,
                        fristName: true, lastName: true,
                        username: true,
                        avatar: true,
                    },
                },
                post: {
                    select: {
                        id: true,
                        content: true,
                        media: { orderBy: { position: "asc" }, take: 1 },
                    },
                },
                comment: {
                    select: {
                        id: true,
                        content: true,
                        createdAt: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });
  
        return notifications;
    } catch (error) {
        console.error("Error fetching notifications:", error);
        throw new Error("Failed to fetch notifications");
    }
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