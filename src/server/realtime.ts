import "server-only";

import { Emitter } from "@socket.io/redis-emitter";
import { createClient } from "redis";

let pendingEmitter: Promise<Emitter> | undefined;

function getEmitter() {
  if (pendingEmitter) return pendingEmitter;

  const publisher = createClient({
    url: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
    disableOfflineQueue: true,
    socket: { connectTimeout: 2000, reconnectStrategy: false },
  });

  publisher.on("end", () => { pendingEmitter = undefined; });
  publisher.on("error", (error) => {
    console.error("Realtime emitter Redis error", error);
    pendingEmitter = undefined;
  });

  pendingEmitter = publisher.connect().then(() => new Emitter({
    publish(channel: string, payload: Buffer) {
      // Feature writes have already committed when an event is published.
      void publisher.publish(channel, payload).catch((error) => {
        console.error("Failed to publish realtime event", error);
      });
    },
  })).catch((error) => {
    pendingEmitter = undefined;
    throw error;
  });

  return pendingEmitter;
}

export const realtime = {
  async toUser(userId: string) {
    return (await getEmitter()).to(`user:${userId}`);
  },
};
