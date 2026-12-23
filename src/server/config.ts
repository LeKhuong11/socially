import "server-only";

import path from "node:path";

function readDuration(name: string, value: string | undefined, fallback: number) {
  if (!value) return fallback;

  const seconds = Number(value);
  if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error(`${name} must be a positive integer in seconds`);
  }

  return seconds;
}

export const config = {
  isProduction: process.env.NODE_ENV === "production",
  auth: {
    jwtSecret: process.env.JWT_SECRET,
    accessTokenDuration: readDuration("ACCESS_TOKEN_DURATION", process.env.ACCESS_TOKEN_DURATION, 3600),
    refreshTokenDuration: readDuration("REFRESH_TOKEN_DURATION", process.env.REFRESH_TOKEN_DURATION, 604800),
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  },
  storage: {
    uploadDir: process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads"),
  },
  realtime: {
    enabled: process.env.REALTIME_ENABLED === "true",
    redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  },
} as const;
