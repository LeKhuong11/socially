import "server-only";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";

export async function getNotifications() {
    try {
        const userId = await getDbUserId();
        if (!userId) return [];
    
        const notifications = await prisma.notification.findMany({
            where: { recipientId: userId },
            include: { actor: { select: { firstName: true, lastName: true, username: true, avatarUrl: true } } },
            orderBy: { createdAt: "desc" },
        });
        const commentId = (data: typeof notifications[number]["data"]) =>
            data && typeof data === "object" && !Array.isArray(data) && typeof data.commentId === "string" ? data.commentId : null;
        const posts = await prisma.post.findMany({
            where: { id: { in: notifications.flatMap(n => n.targetType === "POST" && n.targetId ? [n.targetId] : []) }, authorId: userId, deletedAt: null },
            select: { id: true, content: true, media: { include: { media: true }, orderBy: { position: "asc" }, take: 1 } },
        });
        const comments = await prisma.comment.findMany({
            where: { id: { in: notifications.flatMap(n => commentId(n.data) ?? []) }, postId: { in: posts.map(p => p.id) }, deletedAt: null },
            select: { id: true, content: true },
        });
        const byPost = new Map(posts.map(p => [p.id, p]));
        const byComment = new Map(comments.map(c => [c.id, c]));
        return notifications.map(n => ({ ...n, post: byPost.get(n.targetId ?? ""), comment: byComment.get(commentId(n.data) ?? "") }));
    } catch (error) {
        console.error("Error fetching notifications:", error);
        throw new Error("Failed to fetch notifications");
    }
}
