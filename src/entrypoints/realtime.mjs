import { createServer } from "node:http";
import { parse } from "cookie";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";

const port = Number(process.env.PORT ?? 4000);
const secret = process.env.JWT_SECRET;
const accessDuration = Number.parseInt(process.env.ACCESS_TOKEN_DURATION || "3600", 10);
const publisher = createClient({ url: process.env.REDIS_URL ?? "redis://127.0.0.1:6379" });
const subscriber = publisher.duplicate();
const origins = new Set(
  (process.env.REALTIME_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((origin) => origin.trim()),
);

if (!secret) throw new Error("JWT_SECRET is required");
if (!Number.isSafeInteger(accessDuration) || accessDuration <= 0) {
  throw new Error("ACCESS_TOKEN_DURATION must be a positive number of seconds");
}

publisher.on("error", (error) => console.error("Realtime Redis publisher error", error));
subscriber.on("error", (error) => console.error("Realtime Redis subscriber error", error));

const httpServer = createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    const ready = publisher.isReady && subscriber.isReady;
    response.writeHead(ready ? 200 : 503).end(ready ? "ok" : "Redis unavailable");
    return;
  }

  response.writeHead(404).end();
});

const io = new Server(httpServer, {
  path: "/api/realtime",
  // Next.js rewrites the WebSocket upgrade to the path without a trailing slash.
  addTrailingSlash: false,
  transports: ["websocket"],
  allowRequest: (request, callback) => callback(null, origins.has(request.headers.origin)),
});

io.use((socket, next) => {
  try {
    const { access_token: token } = parse(socket.request.headers.cookie ?? "");
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"], maxAge: accessDuration });

    if (typeof claims !== "object" || typeof claims.userId !== "string" ||
      !claims.userId || !Number.isFinite(claims.exp) || !Number.isFinite(claims.iat) ||
      claims.exp - claims.iat > accessDuration) {
      return next(new Error("Unauthorized"));
    }

    socket.data.userId = claims.userId;
    socket.data.expiresAt = claims.exp * 1000;
    return next();
  } catch {
    return next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${socket.data.userId}`);

  // A successful handshake must not keep the socket authenticated past session expiry.
  const expiresIn = Math.max(0, socket.data.expiresAt - Date.now());
  const expiry = setTimeout(() => socket.disconnect(true), expiresIn);
  socket.once("disconnect", () => clearTimeout(expiry));
});

await Promise.all([publisher.connect(), subscriber.connect()]);
io.adapter(createAdapter(publisher, subscriber));

let redisInterrupted = false;
for (const client of [publisher, subscriber]) {
  client.on("reconnecting", () => { redisInterrupted = true; });
  client.on("ready", () => {
    if (!redisInterrupted || !publisher.isReady || !subscriber.isReady) return;
    redisInterrupted = false;
    // Browser sockets may have stayed open while Redis was unavailable.
    io.local.emit("realtime:resync");
  });
}

httpServer.listen(port, process.env.HOSTNAME || "0.0.0.0", () => {
  console.info(`Realtime listening on port ${port}`);
});
