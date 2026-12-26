# syntax=docker/dockerfile:1
FROM node:22-alpine3.22 AS base
RUN apk add --no-cache openssl
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma/schema/ ./prisma/schema/
COPY prisma/chat-message-client-id.sql prisma/chat-stickers.sql ./prisma/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM deps AS builder
ARG REALTIME_INTERNAL_ORIGIN=http://realtime:4000
ENV REALTIME_INTERNAL_ORIGIN=$REALTIME_INTERNAL_ORIGIN
COPY . .
RUN --mount=type=cache,target=/app/.next/cache npm run build

FROM deps AS realtime
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=4000
COPY src/entrypoints/realtime.mjs ./src/entrypoints/realtime.mjs
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/entrypoints/realtime.mjs"]

FROM base AS runner
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
RUN mkdir -p .next/cache public/uploads && chown node:node .next/cache public/uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD node -e "fetch('http://127.0.0.1:3000/api/tasks').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
