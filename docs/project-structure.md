# Cấu trúc source code

Tài liệu mô tả cách tổ chức source code cho app social.
Stack: **Next.js (App Router) + Prisma + PostgreSQL + Redis + Socket.IO + next-intl + Docker**, thư viện UI (shadcn/ui hoặc tương đương).

---

## 1. Tổng quan: 1 package, 2 entrypoint, 1 image

App cần 2 loại process chạy song song, nhưng **dùng chung toàn bộ code** (Prisma, service, file dịch):

| Process | Chạy bằng | Nhiệm vụ |
|---|---|---|
| `web` | Next.js | Render trang, Server Actions, API |
| `realtime` | `src/entrypoints/realtime.ts` | Giữ kết nối Socket.IO, đẩy event tới client |

Cả 2 nằm trong **một package** (một `package.json`), build ra **một Docker image**, mỗi service chỉ khác lệnh chạy.

> Vì sao không làm monorepo nhiều package: với app nhỏ, workspace + Turborepo + nhiều Dockerfile chỉ thêm cấu hình mà chưa có lợi ích. Code đã chia theo tính năng nên khi team lớn có thể tách ra sau mà không phải viết lại.

```text
social-app/
├─ prisma/
│  ├─ schema/
│  │  ├─ schema.prisma            # generator và datasource
│  │  ├─ user.prisma              # tài khoản, hồ sơ, cài đặt và phiên đăng nhập
│  │  ├─ social.prisma            # kết bạn, follow, block
│  │  ├─ post.prisma              # post, media, comment, reaction, save, poll
│  │  ├─ group.prisma             # group và thành viên
│  │  ├─ messaging.prisma         # conversation và message
│  │  └─ notification.prisma      # notification và report
│  ├─ migrations/
│  └─ seed.ts
├─ messages/                     # next-intl, dùng chung cho web + realtime
│  ├─ vi.json
│  └─ en.json
├─ public/
├─ src/
│  ├─ app/                       # route Next.js
│  ├─ features/                  # nghiệp vụ, chia theo tính năng
│  ├─ components/                # UI dùng chung
│  ├─ server/                    # hạ tầng phía server (db, redis, auth, storage, realtime)
│  ├─ entrypoints/               # điểm khởi chạy realtime
│  ├─ i18n/
│  ├─ lib/
│  └─ middleware.ts              # next-intl + chặn route chưa đăng nhập (Next 16: proxy.ts)
├─ docs/
├─ docker/
│  ├─ Dockerfile                  # build web, realtime và target migrate
│  ├─ docker-compose.yml          # cấu hình production cơ sở
│  ├─ docker-compose.dev.yml      # override cho development
│  └─ Caddyfile                   # proxy khi tự host
├─ docker-start-wsl.sh
├─ .dockerignore                 # đặt tại gốc build context
├─ tsup.config.ts                # build entrypoints/ → dist/
├─ next.config.mjs
├─ .env.example
└─ package.json
```

---

## 1.1 Schema thiết kế và cấu hình Prisma

File docs/schema.prisma là bản thiết kế đầy đủ cho app mới. Khi triển khai, chia các model và enum vào prisma/schema/ theo nhóm ở trên. Các model có thể tham chiếu nhau giữa các file. Mỗi model, enum, generator và datasource được khai báo đúng một lần trong thư mục này.

Schema đang được ứng dụng sử dụng nằm trong prisma/schema/. Những model chỉ có trong bản thiết kế cần được triển khai và migration trước khi app sử dụng.

Với Prisma 6.4.1 hiện tại, bật previewFeatures = ["prismaSchemaFolder"] trong generator của prisma/schema/schema.prisma. Cấu hình đường dẫn trong package.json để npm, Docker và Vercel cùng đọc toàn bộ thư mục.

```json
{
  "prisma": {
    "schema": "prisma/schema"
  }
}
```

Lưu migration tại prisma/migrations/ và seed tại prisma/seed.ts. Chỉ chuyển nguyên định nghĩa sang nhiều file sẽ giữ nguyên cấu trúc database. Thay đổi model cần được quản lý bằng migration.

```bash
npx prisma validate
npx prisma generate
npx prisma migrate dev --name describe_change
```

Với database đã có từ db push, tạo baseline trước khi chuyển sang migrate dev. Production dùng prisma migrate deploy trong bước triển khai riêng.

---

## 2. Chi tiết `src/`

```text
src/
├─ app/
│  ├─ [locale]/
│  │  ├─ (auth)/                 # login, register, forgot-password — layout riêng, không sidebar
│  │  ├─ (main)/                 # layout có header + sidebar
│  │  │  ├─ page.tsx             # feed
│  │  │  ├─ [username]/          # trang cá nhân
│  │  │  ├─ posts/[id]/
│  │  │  ├─ groups/[slug]/
│  │  │  ├─ messages/[[...conversationId]]/
│  │  │  ├─ notifications/
│  │  │  └─ settings/
│  │  ├─ layout.tsx              # NextIntlClientProvider, ThemeProvider, QueryProvider, SocketProvider
│  │  └─ not-found.tsx
│  └─ api/                       # CHỈ cho: upload, feed/seen (sendBeacon), realtime token, webhook, health
│
├─ features/
│  ├─ feed/
│  │  ├─ components/             # FeedList, SeenTracker
│  │  ├─ hooks/                  # useInfiniteFeed, useSeenTracker
│  │  ├─ server/
│  │  │  ├─ feed.service.ts      # buildFeed (thuật toán), logic nghiệp vụ
│  │  │  ├─ feed.queries.ts      # hàm đọc dữ liệu cho Server Component
│  │  │  └─ index.ts             # export phần SERVER
│  │  ├─ actions.ts              # Server Actions ("use server")
│  │  ├─ schemas.ts              # zod validate input
│  │  └─ index.ts                # export phần dùng được ở CLIENT
│  ├─ chat/
│  │  ├─ components/  hooks/  server/  actions.ts  schemas.ts  index.ts
│  │  └─ realtime/handlers.ts    # xử lý event client gửi qua socket (typing, read)
│  ├─ auth/  post/  comment/  reaction/  user/  friend/
│  └─ group/  notification/  sticker/  report/
│
├─ components/
│  ├─ ui/                        # shadcn/ui / thư viện UI — không chứa logic nghiệp vụ
│  ├─ layout/                    # Header, Sidebar, MobileNav
│  ├─ providers/                 # QueryProvider, ThemeProvider, SocketProvider
│  └─ shared/                    # Avatar, TimeAgo, EmptyState, InfiniteList
│
├─ server/                       # chỉ chạy ở server; mỗi file mở đầu bằng import "server-only"
│  ├─ db.ts                      # Prisma client (singleton)
│  ├─ redis.ts
│  ├─ auth.ts                    # session, getCurrentUser(), requireUser()
│  ├─ storage.ts                 # S3 / MinIO, presigned URL để client upload thẳng
│  ├─ rate-limit.ts              # giới hạn đăng nhập, đăng bài, gửi tin
│  ├─ logger.ts                  # pino
│  └─ realtime/
│     ├─ emitter.ts              # web gọi để bắn event (qua Redis)
│     └─ auth.ts                 # tạo + kiểm tra token khi socket kết nối
│
├─ entrypoints/
│  └─ realtime.ts                # Socket.IO server
│
├─ i18n/
│  ├─ routing.ts                 # locales: ['vi', 'en'], defaultLocale: 'vi'
│  ├─ request.ts                 # nạp messages theo locale
│  └─ navigation.ts              # Link, redirect, useRouter có sẵn locale
│
└─ lib/
   ├─ env.ts                     # validate biến môi trường bằng zod — thiếu biến thì không khởi động
   ├─ realtime-events.ts         # tên event + kiểu dữ liệu, dùng chung server và client
   ├─ utils.ts
   └─ constants.ts
```

### 2.1 Quy tắc phụ thuộc

```text
app/, entrypoints/  →  features/  →  server/, lib/
                                  →  components/
```

- `app/` chỉ ghép trang, **không chứa logic**. `page.tsx` gọi query rồi render component.
- Feature này dùng feature khác qua file `index.ts`, không import sâu vào file bên trong.
- `components/ui` không import từ `features/`.
- **Tách 2 file index cho mỗi feature:**
  - `features/x/index.ts`: chỉ component, hook, type — dùng được ở client.
  - `features/x/server/index.ts`: service, queries — chỉ server.
  - Lý do: nếu gộp chung, chỉ cần một Client Component import từ đó là code server bị kéo xuống bundle trình duyệt hoặc build lỗi `server-only`.
- **Service không dùng API riêng của Next** (`revalidatePath`, `cookies()`, `headers()`): service còn được gọi từ `realtime`, nơi không có Next. Các lệnh đó đặt ở `actions.ts`.

### 2.2 Luồng một thao tác ghi

Ví dụ đăng bài:

```text
Form (client)
  → actions.ts      : validate zod, lấy user đăng nhập, rate limit
  → post.service.ts : kiểm tra quyền + logic (parse mention → tạo Notification) trong 1 transaction
  → prisma
  → realtime.toUser(...).emit(...)   : báo thông báo mới
  → actions.ts gọi revalidatePath nếu cần
```

```ts
// features/post/actions.ts
"use server";

export async function createPostAction(input: unknown) {
  const user = await requireUser();
  const data = createPostSchema.parse(input);
  await rateLimit(`post:${user.id}`, { limit: 10, windowSec: 60 });
  const post = await postService.create(user.id, data);
  revalidatePath(`/${user.username}`);
  return post;
}
```

**Kiểm tra quyền** (`canViewPost`, `canComment`, `canMessage`...) đặt ở **service**. Server Action, API route, socket handler đều đi qua cùng một chỗ.

> Sau này có app mobile: Server Actions chỉ dùng được cho web. Khi đó thêm Route Handler `app/api/...` gọi lại đúng service, không phải viết lại logic.

### 2.3 Dữ liệu phía client

| Trường hợp | Cách làm |
|---|---|
| Đọc lần đầu khi mở trang | Server Component gọi `*.queries.ts` |
| Feed cuộn vô hạn, chat, thông báo | TanStack Query (`useInfiniteQuery`): cache, tải trang tiếp, cập nhật khi có event realtime |
| Trạng thái giao diện nhỏ (modal, nháp) | `useState` hoặc Zustand — không cần Redux |

---

## 3. Realtime

### 3.1 Nguyên tắc: ghi dữ liệu qua HTTP, chỉ đẩy event qua socket

| Việc | Đi đường nào | Vì sao |
|---|---|---|
| Gửi tin nhắn, comment, reaction | Server Action / API → lưu DB → bắn event | Có validate, kiểm tra quyền, transaction; dùng lại service |
| Báo tin mới / thông báo mới | Server → socket → client | Chỉ là tín hiệu; mất thì client tải lại từ DB được |
| "Đang gõ...", online | Client ↔ socket trực tiếp, **không lưu DB** | Tần suất cao, chỉ có giá trị tức thời |
| "Đã xem" | Client → socket → handler lưu `lastReadMessageId` → báo người kia | Cần nhanh nhưng vẫn phải lưu |

### 3.2 Luồng gửi tin nhắn

```text
Client A ──Server Action──► chat.service.sendMessage()
                               ├─ kiểm tra quyền, lưu Message, cập nhật unreadCount
                               └─ realtime.toConversation(id).emit("message:new", msg)
                                        │  (publish qua Redis)
                                        ▼
                        process realtime ──socket──► Client B
```

`web` ghi event vào Redis bằng `@socket.io/redis-emitter`; process `realtime` nhận và đẩy tới đúng room.

| Room | Ai ở trong | Dùng cho |
|---|---|---|
| `user:{userId}` | Mọi socket (tab, thiết bị) của 1 user | Thông báo, được thêm vào nhóm chat |
| `conversation:{id}` | Socket của các thành viên cuộc trò chuyện | Tin nhắn mới, đang gõ, đã xem |

### 3.3 Code mẫu

**Bắn event từ service** (chạy trong web):

```ts
// server/realtime/emitter.ts
import "server-only";
import { Emitter } from "@socket.io/redis-emitter";
import { redis } from "@/server/redis";

const emitter = new Emitter(redis);

export const realtime = {
  toUser: (userId: string) => emitter.to(`user:${userId}`),
  toConversation: (id: string) => emitter.to(`conversation:${id}`),
};
```

**Process realtime:**

```ts
// entrypoints/realtime.ts
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { env } from "@/lib/env";
import { verifySocketToken } from "@/server/realtime/auth";
import { registerChatHandlers } from "@/features/chat/realtime/handlers";
import { chatService } from "@/features/chat/server";

const io = new Server(env.REALTIME_PORT, { cors: { origin: env.APP_URL } });
// Chạy nhiều bản realtime vẫn chung event
io.adapter(createAdapter(pubClient, subClient));

// Xác thực ngay khi kết nối: token sai thì từ chối
io.use(async (socket, next) => {
  const user = await verifySocketToken(socket.handshake.auth.token);
  if (!user) return next(new Error("UNAUTHORIZED"));
  socket.data.userId = user.id;
  next();
});

io.on("connection", async (socket) => {
  const userId = socket.data.userId;
  socket.join(`user:${userId}`);
  const conversationIds = await chatService.getActiveConversationIds(userId);
  conversationIds.forEach((id) => socket.join(`conversation:${id}`));

  registerChatHandlers(io, socket);
});
```

**Handler cho event client gửi lên:**

```ts
// features/chat/realtime/handlers.ts
export function registerChatHandlers(io: Server, socket: Socket) {
  const userId = socket.data.userId;

  socket.on("typing", ({ conversationId }) => {
    // Chỉ thành viên (đã join room) mới được gửi
    if (!socket.rooms.has(`conversation:${conversationId}`)) return;
    socket.to(`conversation:${conversationId}`).emit("typing", { conversationId, userId });
  });

  socket.on("read", async ({ conversationId, messageId }) => {
    await chatService.markRead(userId, conversationId, messageId);
    socket.to(`conversation:${conversationId}`).emit("read", { conversationId, userId, messageId });
  });
}
```

**Phía client:**

```ts
// features/chat/hooks/useChatSocket.ts
export function useChatSocket(conversationId: string) {
  const socket = useSocket(); // từ SocketProvider: 1 kết nối dùng chung cả app
  const queryClient = useQueryClient();

  useEffect(() => {
    const onNew = (msg: Message) => {
      if (msg.conversationId !== conversationId) return;
      queryClient.setQueryData(["messages", conversationId], (old) => appendMessage(old, msg));
    };
    socket.on("message:new", onNew);
    return () => {
      socket.off("message:new", onNew);
    };
  }, [socket, conversationId, queryClient]);
}
```

### 3.4 Lưu ý

- **Token cho socket:** client gọi `GET /api/realtime/token` để lấy token ngắn hạn (VD JWT sống 5 phút) rồi gửi khi kết nối. Không gửi cookie phiên sang domain/port khác.
- **Được thêm vào nhóm chat mới:** service gọi `realtime.toUser(id).socketsJoin("conversation:...")` để socket đang mở của user vào room mới, rồi bắn `conversation:joined`.
- **Mất kết nối rồi kết nối lại:** client tải lại tin nhắn từ API kể từ tin cuối đang có. **Không giả định socket không bao giờ mất event.**
- Tên event và kiểu dữ liệu khai báo một chỗ ở `lib/realtime-events.ts` để server và client không lệch nhau.

---

## 4. Thông báo realtime trong app

Bảng Notification lưu lịch sử và trạng thái đã đọc. Socket.IO cập nhật chuông, số chưa đọc và danh sách khi người nhận đang mở app.

UserSetting.inAppNotificationsEnabled điều khiển popup và âm thanh realtime. Lịch sử, danh sách thông báo và số chưa đọc vẫn cập nhật khi tắt tùy chọn này. SocketProvider áp dụng lựa chọn trên từng thiết bị khi nhận event.

1. Service kiểm tra quyền và lưu hành động cùng Notification trong một transaction.
2. Sau khi transaction commit thành công, web phát event notification:new tới room user:{recipientId} qua Redis.
3. Client cập nhật hoặc tải lại danh sách và số chưa đọc bằng TanStack Query. Dùng ID thông báo để tránh thêm trùng.
4. Khi mở app hoặc kết nối lại, client tải lại dữ liệu từ PostgreSQL để nhận các thông báo đã bỏ lỡ.
5. Thao tác đánh dấu đã đọc xác nhận người dùng sở hữu thông báo. Sau khi lưu, phát notification:read tới room người dùng để đồng bộ các tab và thiết bị.

Nếu phát event thất bại sau khi dữ liệu đã commit, ghi log và giữ kết quả thao tác thành công. Client đối chiếu lại database khi reconnect hoặc cửa sổ được focus. PostgreSQL là nguồn dữ liệu chính cho thông báo.

Phạm vi triển khai hiện tại gồm thông báo trong app khi like, react, comment, trả lời, chia sẻ, kết bạn và tương tác trong group. Các thay đổi bộ đếm phải xử lý được sự kiện trùng hoặc đến sai thứ tự bằng cách tải lại số từ server.

---

## 5. Đa ngôn ngữ với next-intl

- **Chia namespace theo tính năng** trong file dịch: `"common"`, `"feed"`, `"post"`, `"chat"`, `"settings"`... Component chỉ dùng namespace của mình: `useTranslations('post')`.
- **Bật type-safe cho khóa dịch** (khai báo kiểu messages toàn cục theo docs next-intl) → gõ sai khóa là lỗi lúc build.
- **Đồng bộ với `UserSetting.language`**:
  - Đăng nhập → chuyển sang locale user đã chọn.
  - Đổi ngôn ngữ trong cài đặt → cập nhật DB + cookie `NEXT_LOCALE`.
- **Ngày giờ**: dùng `useFormatter()` / `getFormatter()` với `timeZone` từ `UserSetting.timezone` ("5 phút trước", "08/12/2026").
- **Nội dung thông báo trong app** dùng mã loại thông báo và dữ liệu đối tượng. Client dịch theo ngôn ngữ hiện tại của người nhận.

---

## 6. Docker

Các ví dụ dưới đây mô tả phương án tự host bằng Docker. Nếu tiếp tục deploy web trên Vercel, đặt process realtime trên dịch vụ chạy Node.js lâu dài, dùng chung PostgreSQL và Redis với web. CI triển khai web và realtime theo cùng phiên bản. Cấu hình URL realtime, CORS và biến môi trường riêng cho Production và Preview.

### 6.1 Development — `docker/docker-compose.dev.yml`

| Service | Dùng để |
|---|---|
| `postgres` | Database |
| `redis` | Socket.IO adapter/emitter, rate limit, cache |
| `minio` | Giả lập S3 để upload ảnh |

Compose cơ sở nằm trong docker/docker-compose.yml. File docker/docker-compose.dev.yml override lệnh chạy, mount source từ ..:/app và giữ node_modules, .next trong volume riêng. Cả hai dùng build context là gốc repository.

Chạy các lệnh từ thư mục gốc. Đường dẫn env_file trong Compose tính từ thư mục docker/, còn --env-file tính từ thư mục đang chạy lệnh.

```bash
# Production tự host
docker compose --env-file .env.production -f docker/docker-compose.yml up --build -d --wait

# Development
docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.dev.yml up --build -d --wait
```

Khi chọn chạy các process trên máy, chỉ khởi động postgres, redis và minio từ cấu hình development trước khi chạy npm run dev.

Khi dev chỉ hạ tầng chạy trong Docker; 2 process chạy trên máy cho nhanh và có hot reload:

```json
{
  "scripts": {
    "dev": "concurrently -n web,rt \"next dev\" \"tsx watch src/entrypoints/realtime.ts\"",
    "build": "next build && tsup",
    "start:web": "node server.js",
    "start:realtime": "node dist/realtime.js"
  }
}
```

### 6.2 Build entrypoints — `tsup.config.ts`

```ts
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/entrypoints/realtime.ts"],
  outDir: "dist",
  format: ["cjs"],
  platform: "node",
  target: "node22",
  bundle: true,
  // Gói hết thư viện vào file build; riêng Prisma dùng bản có sẵn trong node_modules của standalone
  noExternal: [/.*/],
  external: ["@prisma/client", ".prisma/client"],
  esbuildOptions(options) {
    // "server-only" sẽ throw khi chạy ngoài Next → thay bằng module rỗng
    options.alias = { "server-only": "./src/lib/empty.ts" };
  },
});
```

### 6.3 Image — `docker/Dockerfile`

Một image chứa cả Next `standalone` lẫn `dist/` của realtime. Thêm target `migrate` để chạy migration.

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma/schema/ ./prisma/schema/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM deps AS build
COPY . .
RUN npx prisma generate && npm run build

# Chạy migration: cần Prisma CLI nên dùng tầng có đủ node_modules
FROM build AS migrate
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Không chạy bằng root
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/dist ./dist
COPY --from=build --chown=app:app /app/messages ./messages
USER app
EXPOSE 3000 4000
CMD ["node", "server.js"]
```

`next.config.mjs`:

```ts
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

export default withNextIntl({
  output: "standalone",
});
```

### 6.4 Production — `docker/docker-compose.yml`

```yaml
services:
  migrate:
    build: { context: .., dockerfile: docker/Dockerfile, target: migrate }
    env_file: ../.env.production

  web:
    build: { context: .., dockerfile: docker/Dockerfile, target: runner }
    command: ["node", "server.js"]
    env_file: ../.env.production
    depends_on:
      migrate: { condition: service_completed_successfully }

  realtime:
    build: { context: .., dockerfile: docker/Dockerfile, target: runner }
    command: ["node", "dist/realtime.js"]
    env_file: ../.env.production
    depends_on:
      migrate: { condition: service_completed_successfully }

  proxy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile", "caddy_data:/data"]

volumes:
  caddy_data:
```

```text
# Caddyfile — HTTPS tự động; /socket.io sang realtime, còn lại sang web
example.com {
  reverse_proxy /socket.io/* realtime:4000
  reverse_proxy web:3000
}
```

**Lưu ý:**

- **Không chạy migrate lúc app khởi động**: nhiều bản chạy song song sẽ migrate chồng nhau.
- `postgres`, `redis` ở prod nên dùng dịch vụ quản lý (RDS, Neon, Upstash...). Tự host thì phải có volume + backup.
- `.dockerignore`: loại `node_modules`, `.next`, `dist`, `.env*`, `.git`.
- Secret chỉ truyền qua biến môi trường, **không** đưa vào image.
- File user upload lưu ở S3 / MinIO, **không** lưu trong container.

---

## 7. Chất lượng code & vận hành

| Việc | Công cụ |
|---|---|
| Lint, format | ESLint + Prettier, chạy trước commit bằng husky + lint-staged |
| Kiểm tra kiểu | `tsc --noEmit` trong CI |
| Unit test | Vitest — test service, nhất là `buildFeed` và các hàm kiểm tra quyền |
| E2E test | Playwright — đăng ký, đăng bài, comment, chat |
| CI | GitHub Actions: lint → typecheck → test → build image → push registry |
| Theo dõi lỗi | Sentry (cả web, realtime) |
| Log | pino (JSON) → gom về Loki / Datadog |
| Biến môi trường | `lib/env.ts` validate bằng zod + `.env.example` liệt kê đủ biến |

---

## 8. Thứ tự triển khai đề xuất

1. Khởi tạo project, Prisma nhiều file trong `prisma/schema/`, cấu hình `docker/` và `lib/env.ts`
2. Đăng nhập (email/password + Google)
3. Post, comment, reaction → feed (xem [feed-algorithm.md](feed-algorithm.md))
4. Kết bạn, follow, chặn
5. Thông báo (lưu DB + realtime)
6. Chat (`entrypoints/realtime.ts`)
7. Group
8. Dockerfile + compose prod + CI
