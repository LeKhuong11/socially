import { beforeEach, describe, expect, it, vi } from "vitest";
import { markNotificationsAsRead } from "./actions";
import { realtimeEvents } from "../../lib/realtime-events";

const { getDbUserId, publishUserEvent, updateMany } = vi.hoisted(() => ({
  getDbUserId: vi.fn(),
  publishUserEvent: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock("@/server/auth", () => ({ getDbUserId }));
vi.mock("@/server/db", () => ({ prisma: { notification: { updateMany } } }));
vi.mock("@/server/realtime", () => ({ publishUserEvent }));
vi.mock("@/lib/realtime-events", () => import("../../lib/realtime-events"));
vi.mock("./server/queries", () => ({ getNotificationPreview: vi.fn(), getNotifications: vi.fn() }));

describe("markNotificationsAsRead", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const recipientId = "authenticated-user";

  beforeEach(() => {
    vi.resetAllMocks();
    getDbUserId.mockResolvedValue(recipientId);
  });

  it("marks only the selected unread notification of the current user and then signals their tabs", async () => {
    updateMany.mockImplementationOnce(async () => {
      expect(publishUserEvent).not.toHaveBeenCalled();
      return { count: 1 };
    });

    await expect(markNotificationsAsRead([id])).resolves.toEqual({ success: true });
    expect(updateMany).toHaveBeenCalledWith({
      where: { recipientId, readAt: null, id: { in: [id] } },
      data: { readAt: expect.any(Date) },
    });
    expect(publishUserEvent).toHaveBeenCalledWith([recipientId], realtimeEvents.notificationsChanged);
  });

  it("does not signal if the update matches no unread notifications", async () => {
    updateMany.mockResolvedValue({ count: 0 });
    await expect(markNotificationsAsRead([id])).resolves.toEqual({ success: true });
    expect(publishUserEvent).not.toHaveBeenCalled();
  });

  it("does not mutate notifications for an unauthenticated request", async () => {
    getDbUserId.mockResolvedValue(null);
    await expect(markNotificationsAsRead([id])).resolves.toEqual({ success: false });
    expect(updateMany).not.toHaveBeenCalled();
  });
});
