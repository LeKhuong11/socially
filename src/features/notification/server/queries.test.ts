import { beforeEach, describe, expect, it, vi } from "vitest";
import { getNotificationPreview } from "./queries";

const { count, findMany, findPosts, findComments, getDbUserId } = vi.hoisted(() => ({
  count: vi.fn(),
  findMany: vi.fn(),
  findPosts: vi.fn(),
  findComments: vi.fn(),
  getDbUserId: vi.fn(),
}));

vi.mock("@/server/auth", () => ({ getDbUserId }));
vi.mock("@/server/db", () => ({
  prisma: {
    notification: { count, findMany },
    post: { findMany: findPosts },
    comment: { findMany: findComments },
  },
}));
vi.mock("@/features/post/server/visibility", () => import("../../post/server/visibility"));

describe("notification preview", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    findPosts.mockResolvedValue([]);
    findComments.mockResolvedValue([]);
  });

  it("limits notifications to five without limiting the unread count", async () => {
    const recipientId = "current-recipient";
    getDbUserId.mockResolvedValue(recipientId);
    count.mockResolvedValue(6);
    findMany.mockResolvedValue(Array.from({ length: 5 }, (_, index) => ({
      id: `notice-${index}`, type: "NEW_FOLLOWER", data: null, targetId: null,
      targetType: null, readAt: null, createdAt: new Date(2026, 0, 1, 5 - index),
    })));

    const preview = await getNotificationPreview();

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      take: 5,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      where: { recipientId },
    }));
    expect(count).toHaveBeenCalledWith({ where: { recipientId, readAt: null } });
    expect(preview.notifications.map(item => item.id)).toEqual([
      "notice-0", "notice-1", "notice-2", "notice-3", "notice-4",
    ]);
    expect(preview.unreadCount).toBe(6);
  });

  it("returns an empty preview without querying the database for a guest", async () => {
    getDbUserId.mockResolvedValue(null);
    await expect(getNotificationPreview()).resolves.toEqual({ notifications: [], unreadCount: 0 });
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
  });

  it("links a reply on another user's visible post without attaching comments from other posts", async () => {
    const postId = "00000000-0000-4000-8000-000000000010";
    const otherPostId = "00000000-0000-4000-8000-000000000020";
    const commentId = "00000000-0000-4000-8000-000000000030";
    const mismatchedCommentId = "00000000-0000-4000-8000-000000000040";
    getDbUserId.mockResolvedValue("recipient");
    count.mockResolvedValue(2);
    findMany.mockResolvedValue([
      { id: "notice-1", targetId: postId, targetType: "POST", data: { commentId } },
      { id: "notice-2", targetId: postId, targetType: "POST", data: { commentId: mismatchedCommentId } },
    ]);
    const post = { id: postId, author: { username: "other-author" } };
    findPosts.mockResolvedValue([post]);
    findComments.mockResolvedValue([
      { id: commentId, postId, content: "Reply" },
      { id: mismatchedCommentId, postId: otherPostId, content: "Different thread" },
    ]);

    const { notifications } = await getNotificationPreview();
    const [postQuery] = findPosts.mock.calls[0];

    expect(postQuery.where).not.toHaveProperty("authorId");
    expect(postQuery.where).toMatchObject({
      id: { in: [postId, postId] },
      deletedAt: null,
      status: "PUBLISHED",
      OR: expect.arrayContaining([{ visibility: "PUBLIC" }, { authorId: "recipient" }]),
    });
    expect(notifications[0]).toMatchObject({ post, comment: { id: commentId } });
    expect(notifications[1].comment).toBeUndefined();
  });
});
