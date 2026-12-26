"use server";

import { getNotificationPreview as queryPreview, getNotifications as queryNotifications } from "./server/queries";
import { getDbUserId } from "@/server/auth";
import { prisma } from "@/server/db";
import { publishUserEvent } from "@/server/realtime";
import { realtimeEvents } from "@/lib/realtime-events";
import { z } from "zod";

export async function getNotifications() {
    return queryNotifications();
}

export async function getNotificationPreview() {
    return queryPreview();
}

export async function markNotificationsAsRead(notificationIds: string[]) {
    try {
        const ids = z.array(z.uuid()).safeParse(notificationIds);
        if (!ids.success) return { success: false };
        const recipientId = await getDbUserId();
        if (!recipientId) return { success: false };

        const updated = await prisma.notification.updateMany({
            where: { recipientId, readAt: null, id: { in: ids.data } },
            data: { readAt: new Date() },
        });
        if (updated.count) await publishUserEvent([recipientId], realtimeEvents.notificationsChanged);

        return { success: true };
    } catch (error) {
        console.error("Error marking notifications as read:", error);
        return { success: false };
    }
}
