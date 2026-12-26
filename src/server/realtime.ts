import "server-only";

import { Emitter } from "@socket.io/redis-emitter";
import { createClient } from "redis";
import { config } from "./config";
import type { RealtimeEvent } from "@/lib/realtime-events";

let pendingEmitter: Promise<Emitter> | undefined;

function getEmitter() {
  if (pendingEmitter) return pendingEmitter;

  const publisher = createClient({
    url: config.realtime.redisUrl,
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

export async function publishUserEvent(userIds: readonly string[], event: RealtimeEvent) {
  if (!config.realtime.enabled || userIds.length === 0) return;

  try {
    const emitter = await getEmitter();
    emitter.to([...new Set(userIds)].map((id) => `user:${id}`)).emit(event);
  } catch (error) {
    console.error("Failed to emit realtime event", error);
  }
}
