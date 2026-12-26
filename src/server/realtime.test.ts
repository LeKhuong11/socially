import { beforeEach, describe, expect, it, vi } from "vitest";

const { connect, emit, to, config } = vi.hoisted(() => ({
  connect: vi.fn(),
  emit: vi.fn(),
  to: vi.fn(),
  config: { realtime: { enabled: true, redisUrl: "redis://localhost:6379" } },
}));

vi.mock("./config", () => ({ config }));
vi.mock("redis", () => ({ createClient: () => ({ connect, on: vi.fn() }) }));
vi.mock("@socket.io/redis-emitter", () => ({ Emitter: class { to = to; } }));

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  connect.mockResolvedValue(undefined);
  to.mockReturnValue({ emit });
  config.realtime.enabled = true;
});

describe("publishUserEvent", () => {
  it("targets each private room once", async () => {
    const { publishUserEvent } = await import("./realtime");
    await publishUserEvent(["a", "b", "a"], "friends:changed");
    expect(to).toHaveBeenCalledExactlyOnceWith(["user:a", "user:b"]);
    expect(emit).toHaveBeenCalledExactlyOnceWith("friends:changed");
  });

  it("skips Redis when realtime is off", async () => {
    config.realtime.enabled = false;
    const { publishUserEvent } = await import("./realtime");
    await publishUserEvent(["a"], "notifications:changed");
    expect(connect).not.toHaveBeenCalled();
  });

  it("keeps Redis errors out of the write response and reconnects on the next event", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      connect.mockRejectedValueOnce(new Error("Redis unavailable"));
      const { publishUserEvent } = await import("./realtime");
      await expect(publishUserEvent(["a"], "chat:changed")).resolves.toBeUndefined();
      expect(emit).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledOnce();

      await publishUserEvent(["a"], "chat:changed");
      expect(emit).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });
});
