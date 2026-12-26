import "server-only";

import { prisma } from "@/server/db";
import { getDbUserId } from "@/server/auth";
import { visiblePosts } from "@/features/post/server/visibility";

async function findNotifications(userId: string, take?: number) {
    try {
        const notifications = await prisma.notification.findMany({
            where: { recipientId: userId },
            select: {
                id: true,
                type: true,
                targetType: true,
                targetId: true,
                data: true,
                readAt: true,
                createdAt: true,
                actor: { select: { firstName: true, lastName: true, username: true, avatarUrl: true, deletedAt: true } },
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take,
        });
        if (!notifications.length) return [];

        const commentId = (data: typeof notifications[number]["data"]) =>
            data && typeof data === "object" && !Array.isArray(data) && typeof data.commentId === "string" &&
            /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(data.commentId) ? data.commentId : null;
        const posts = await prisma.post.findMany({
            where: {
                ...visiblePosts(userId),
                id: { in: notifications.flatMap(n => n.targetType === "POST" && n.targetId ? [n.targetId] : []) },
            },
            select: {
                id: true, content: true, author: { select: { username: true } },
                media: { select: { media: { select: { url: true } } }, orderBy: { position: "asc" }, take: 1 },
            },
        });
        const comments = await prisma.comment.findMany({
            where: {
                id: { in: notifications.flatMap(n => commentId(n.data) ?? []) },
                postId: { in: posts.map(p => p.id) }, deletedAt: null, isHidden: false,
            },
            select: { id: true, postId: true, content: true },
        });
        const byPost = new Map(posts.map(p => [p.id, p]));
        const byComment = new Map(comments.map(c => [c.id, c]));
        return notifications.map(({ data, targetType, targetId, actor, ...notification }) => {
            const post = targetType === "POST" ? byPost.get(targetId ?? "") : undefined;
            const comment = byComment.get(commentId(data) ?? "");
            return {
                ...notification,
                actor: actor?.deletedAt ? null : actor,
                post,
                comment: post && comment?.postId === post.id ? comment : undefined,
            };
        });
    } catch (error) {
        console.error("Error fetching notifications:", error);
        throw new Error("Failed to fetch notifications");
    }
}

export async function getNotifications() {
    const userId = await getDbUserId();
    return userId ? findNotifications(userId) : [];
}

export async function getNotificationPreview() {
    const userId = await getDbUserId();
    if (!userId) return { notifications: [], unreadCount: 0 };

    const [notifications, unreadCount] = await Promise.all([
        findNotifications(userId, 5),
        prisma.notification.count({ where: { recipientId: userId, readAt: null } }),
    ]);
    return { notifications, unreadCount };
}
