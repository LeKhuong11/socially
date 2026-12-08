import "server-only";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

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
