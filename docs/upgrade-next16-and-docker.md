# Nâng cấp Next.js 14 → 16 và build Docker cho production

Áp dụng cho app **socially** (Next 14.2.22 + Prisma 6 + next-intl 3 + Radix/shadcn + uploadthing + Firebase).
Tài liệu dùng `npm`; nếu dùng `pnpm` thì đổi lệnh tương ứng (`npm ci` → `pnpm install --frozen-lockfile`...).

Thông tin phiên bản và lỗ hổng kiểm tra trên npm ngày 2026-12-10.

---

## Phần 1 — Nâng cấp lên Next 16

### 1.1 Vì sao phải nâng

Kết quả `npm audit` cho `next`:

| Phiên bản | Lỗ hổng đã công bố |
|---|---|
| `next@14.2.22` (hiện tại) | **34**: 4 critical, 11 high, còn lại moderate/low |
| `next@16.5.1` | Không có |

Nhánh 14 đã ngừng nhận bản vá (bản cuối 14.2.35), nhiều lỗ hổng chỉ sửa từ 15.5.x trở lên → **lên 14.2.35 không đủ**.

Các lỗ hổng critical đáng chú ý với app này:

| Lỗ hổng | Ảnh hưởng | Liên quan |
|---|---|---|
| [GHSA-f82v-jwr5-mffw](https://github.com/advisories/GHSA-f82v-jwr5-mffw) — vượt qua middleware (CVE-2025-29927) | Thêm header `x-middleware-subrequest` là bỏ qua toàn bộ middleware → vào được trang cần đăng nhập | Có, nếu kiểm tra đăng nhập trong `middleware.ts` |
| [GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) — chạy code từ xa qua Image Optimization (SVG) | Không cần đăng nhập vẫn chạy được code trên server | Có thể — app dùng `next/image` + `sharp` + ảnh upload |
| [GHSA-2xp9-vwfh-vxw4](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4) — chạy code từ xa qua Image Optimization (AVIF) | Như trên | Có thể |
| [GHSA-p293-qw3h-jr36](https://github.com/advisories/GHSA-p293-qw3h-jr36) — chạy code từ xa khi host trên Windows | Như trên | Chỉ khi server chạy Windows |

### 1.2 Giảm rủi ro trong lúc chưa nâng xong

- Chặn header `x-middleware-subrequest` ở Nginx / CDN (đã có trong cấu hình Nginx ở mục 2.7).
- Không chỉ dựa vào middleware để kiểm tra đăng nhập: kiểm tra lại trong từng Server Action, Route Handler, trang server (`requireUser()`). **Giữ cách này cả sau khi nâng cấp.**
- Image Optimization: giữ `dangerouslyAllowSVG: false`, giới hạn `images.remotePatterns` chỉ domain uploadthing, hoặc đặt `unoptimized` cho ảnh user upload.

### 1.3 Phiên bản đích

| Thư viện | Hiện tại | Đích | Ghi chú |
|---|---|---|---|
| `next` | 14.2.22 | **16.5.1** | Ghi cố định, không dùng `^` |
| `react`, `react-dom` | ^18 | **^19** | |
| `@types/react`, `@types/react-dom` | ^18 | **^19** | |
| `next-intl` | ^3.26.3 | **^4** | Bản 3.x chỉ hỗ trợ tới Next 15 — **bắt buộc** |
| `eslint` | ^8 | **^9** | `eslint-config-next@16` yêu cầu ESLint ≥ 9 — **bắt buộc** |
| `eslint-config-next` | 14.2.22 | **16.5.1** | |
| `@types/node` | ^20 | ^22 | Theo Node dùng trong Docker |
| Node.js | — | **22** | Next 16 yêu cầu ≥ 20.9 |

Các thư viện còn lại **đã hỗ trợ React 19**, chỉ cần `npm update` trong dải `^` hiện tại:

| Thư viện | Trạng thái |
|---|---|
| `@radix-ui/*` | ✅ Các bản 1.1.x / 2.1.x mới khai báo hỗ trợ React 19 |
| `lucide-react` 0.469 | ✅ |
| `next-themes` 0.4.x | ✅ |
| `react-hot-toast` 2.x | ✅ (`react >=16`) |
| `@uploadthing/react`, `uploadthing` 7.x | ✅ React 19, Next `*` |
| `firebase`, `bcryptjs`, `jsonwebtoken`, `zod`, `date-fns`, `sharp`, `clsx`, `tailwind-merge`, `class-variance-authority` | ✅ Không phụ thuộc React/Next |
| `tailwindcss` 3.4 | ✅ **Giữ v3**, không nâng v4 cùng lúc |
| **`react-google-button` 0.8.0** | ⚠️ Thư viện cũ, lâu không cập nhật. Chạy thử; lỗi thì thay bằng nút tự viết (mục 1.5.6) |

### 1.4 Các bước thực hiện

```bash
# 0. Work on a separate branch
git checkout -b chore/upgrade-next-16

# 1. Upgrade Next + React and run official codemods (async params/cookies, middleware -> proxy...)
npx @next/codemod@latest upgrade latest

# 2. Fix React 19 type changes
npx types-react-codemod@latest preset-19 ./src

# 3. Libraries that must be upgraded
npm install next@16.5.1 next-intl@^4
npm install -D eslint@^9 eslint-config-next@16.5.1 @types/node@^22

# 4. Bump the remaining libraries within their current ^ ranges
npm update

# 5. Apply the manual fixes in section 1.5, then verify
npx tsc --noEmit
npm run lint
npm run build
```

Nếu muốn đi chậm và chắc hơn: lên 15 trước (`npx @next/codemod@latest upgrade 15`), build + test, rồi mới lên 16.

### 1.5 Những chỗ phải sửa code

#### 1.5.1 Request API thành async (thay đổi nhiều file nhất)

Áp dụng cho `params`, `searchParams` (page, layout, route handler, `generateMetadata`) và `cookies()`, `headers()`, `draftMode()`. Next 16 **bỏ hẳn** cách dùng đồng bộ. Codemod sửa được phần lớn; kiểm tra lại các chỗ còn sót:

```tsx
// Before (Next 14)
export default function Page({ params }: { params: { id: string } }) {
  const token = cookies().get("token")?.value;
  return <Post id={params.id} />;
}

// After (Next 16)
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = (await cookies()).get("token")?.value;
  return <Post id={id} />;
}
```

Client Component nhận `params`: dùng `use(params)` hoặc hook `useParams()`.

Tìm chỗ cần kiểm tra:

```bash
grep -rn "cookies()\|headers()\|draftMode()" src
grep -rln "params\|searchParams" src/app
```

#### 1.5.2 `middleware.ts` → `proxy.ts`

Next 16 đổi tên file middleware thành `proxy.ts` và chỉ chạy runtime **Node** (không còn Edge).

- Codemod đổi tên file. Nếu file có `export const runtime = "edge"` thì xóa.
- **Điểm cộng:** chạy Node nên dùng được `jsonwebtoken` trực tiếp trong proxy (Next 14 chạy Edge nên không dùng được).

```ts
// src/proxy.ts
import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import jwt from "jsonwebtoken";
import { routing } from "./i18n/routing";

const intl = createIntlMiddleware(routing);
const PROTECTED_PATHS = ["/settings", "/messages"];

export default function proxy(req: NextRequest) {
  // Strip the locale prefix only when it is a whole segment ("/en/..."), so "/events" is not mangled
  const path = req.nextUrl.pathname.replace(/^\/(vi|en)(?=\/|$)/, "") || "/";
  if (PROTECTED_PATHS.some((p) => path.startsWith(p))) {
    const token = req.cookies.get("token")?.value;
    try {
      jwt.verify(token ?? "", process.env.JWT_SECRET!);
    } catch {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }
  return intl(req);
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
```

> Proxy chỉ là lớp chặn đầu tiên để chuyển hướng cho tiện. **Kiểm tra quyền thật sự vẫn phải làm ở server** (Server Action, Route Handler, trang server).

#### 1.5.3 next-intl 3 → 4

Đối chiếu với hướng dẫn nâng cấp 4.0 trên trang chủ next-intl. Các file thường phải sửa:

```ts
// src/i18n/routing.ts
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["vi", "en"],
  defaultLocale: "vi",
});
```

```ts
// src/i18n/request.ts
// v4: requestLocale is a Promise, and the config MUST return `locale`
import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
```

```ts
// src/i18n/navigation.ts
// Replaces createSharedPathnamesNavigation / createLocalizedPathnamesNavigation
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
```

```tsx
// src/app/[locale]/layout.tsx
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        {/* v4 inherits messages from the server config, no `messages` prop needed */}
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
```

#### 1.5.4 ESLint 9

Xóa `.eslintrc.json`, tạo `eslint.config.mjs` (theo mẫu `create-next-app` của Next 16):

```js
// eslint.config.mjs
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
```

Next 16 bỏ lệnh `next lint` → sửa script trong `package.json`:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "postinstall": "prisma generate"
  }
}
```

#### 1.5.5 Kiểu React 19

Codemod `types-react-codemod` sửa phần lớn. Các lỗi hay còn sót:

| Lỗi | Sửa |
|---|---|
| `useRef()` không có tham số | `useRef<HTMLDivElement>(null)` |
| `JSX.Element` không tìm thấy | `React.JSX.Element` |
| `useFormState` | Đổi thành `useActionState` (import từ `react`) |

#### 1.5.6 Thay `react-google-button` (nếu lỗi)

```tsx
"use client";
import { Button } from "@/components/ui/button";

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button type="button" variant="outline" className="w-full gap-2" onClick={onClick} disabled={disabled}>
      <img src="/icons/google.svg" alt="" width={18} height={18} />
      Đăng nhập với Google
    </Button>
  );
}
```

#### 1.5.7 Cache mặc định thay đổi (từ Next 15)

Không báo lỗi nhưng có thể làm app **chạy khác đi**:

- `fetch()` **không còn cache mặc định** → chỗ nào cần cache phải ghi rõ `cache: "force-cache"` hoặc `next: { revalidate: 60 }`.
- Route Handler `GET` không còn cache mặc định.
- Bộ nhớ đệm của trình duyệt khi chuyển trang không giữ dữ liệu trang động nữa.

→ Kiểm tra lại tốc độ và số lần gọi API ở các trang chính.

#### 1.5.8 `next.config`

```ts
// next.config.ts
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const ONE_DAY_SECONDS = 60 * 60 * 24;

const nextConfig: NextConfig = {
  // Required for the Docker image in Part 2
  output: "standalone",
  // nginx already gzips responses; skip compression in Node to save CPU (set true if there is no nginx)
  compress: false,
  // Do not advertise "X-Powered-By: Next.js"
  poweredByHeader: false,
  images: {
    // Only allow images from uploadthing; match the hostnames the app actually uses
    remotePatterns: [
      { protocol: "https", hostname: "utfs.io" },
      { protocol: "https", hostname: "*.ufs.sh" },
    ],
    dangerouslyAllowSVG: false,
    // WebP only: AVIF encoding is CPU-heavy and was the vector of a past RCE advisory
    formats: ["image/webp"],
    minimumCacheTTL: ONE_DAY_SECONDS,
  },
  experimental: {
    serverActions: {
      // Default is 1mb; keep it at or below nginx client_max_body_size
      bodySizeLimit: "2mb",
      // Only needed when requests reach the app with a different Host (CDN, extra domains)
      // allowedOrigins: ["example.com", "www.example.com"],
    },
  },
};

export default withNextIntl(nextConfig);
```

- `experimental.serverComponentsExternalPackages` → `serverExternalPackages` (nếu có).
- Next 16 bỏ lệnh `next lint` → nếu `next.config` cũ có khối `eslint: { ... }` thì xóa. Kiểm tra **không** có `typescript.ignoreBuildErrors: true` (để lỗi kiểu không lọt lên production).
- Có cấu hình `webpack` riêng: Next 16 build bằng Turbopack mặc định → chuyển sang cấu hình tương ứng của Turbopack, hoặc build bằng `next build --webpack`.
- Bỏ `serverRuntimeConfig` / `publicRuntimeConfig` (nếu có) → dùng biến môi trường.

### 1.6 Checklist kiểm tra sau khi nâng

- [ ] `npx tsc --noEmit` không lỗi
- [ ] `npm run lint` không lỗi
- [ ] `npm run build` thành công
- [ ] `npm audit --omit=dev` không còn lỗ hổng high/critical
- [ ] Đăng ký, đăng nhập email/password, đăng nhập Google (Firebase)
- [ ] Trang cần đăng nhập: chưa đăng nhập thì bị chuyển về `/login`
- [ ] Đổi ngôn ngữ vi ↔ en, URL có locale đúng, reload vẫn giữ ngôn ngữ
- [ ] Giao diện sáng/tối (next-themes), không nháy màu khi load
- [ ] Upload ảnh (uploadthing), ảnh hiển thị qua `next/image`
- [ ] Dialog, dropdown, select, tabs (Radix) mở/đóng bình thường
- [ ] Toast (react-hot-toast) hiển thị
- [ ] Console trình duyệt không có cảnh báo hydration / React 19

### 1.7 Quay lại bản cũ nếu có sự cố

- Làm trên branch riêng, merge khi checklist đạt.
- Image Docker gắn tag theo commit SHA (Phần 2) → lỗi trên production thì deploy lại tag cũ.
- Nâng cấp này không đổi schema DB, nên quay lại bản cũ không cần rollback migration.

---

## Phần 2 — Build Docker cho production

Kiến trúc khi chạy:

```text
Internet ──443──► nginx ──► web (Next.js, nhiều container) ──► PostgreSQL
                  │
                  └─ HTTPS, nén, cache static, chặn header độc hại, giới hạn request
```

### 2.1 Chọn base image: `node:22-bookworm-slim`

| | Alpine | **bookworm-slim** (chọn) |
|---|---|---|
| Dung lượng | Nhỏ hơn ~40–60MB | Lớn hơn chút |
| Prisma, `sharp` | Hay lỗi thư viện, phải cài thêm `openssl`, `libc6-compat`, chỉnh `binaryTargets` | Chạy thẳng |
| Hiệu năng | Dùng `musl`, có thể chậm hơn khi cấp phát bộ nhớ nhiều | Dùng `glibc`, ổn định |

### 2.2 `Dockerfile`

```dockerfile
# syntax=docker/dockerfile:1.7
ARG NODE_VERSION=22.12.0

# ---------- base ----------
FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma needs openssl at runtime
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---------- deps: re-run only when the lockfile or Prisma schema changes ----------
FROM base AS deps
COPY package.json package-lock.json ./
# Copy prisma BEFORE installing: the postinstall script runs "prisma generate" and needs the schema
COPY prisma ./prisma
RUN --mount=type=cache,target=/root/.npm \
    npm ci

# ---------- migrate: only needs deps + prisma, no Next build ----------
FROM deps AS migrate
CMD ["npx", "prisma", "migrate", "deploy"]

# ---------- build ----------
FROM deps AS build
COPY . .
# NEXT_PUBLIC_* values are inlined into the client bundle at build time (see 2.4)
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_FIREBASE_API_KEY
ARG NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
ARG NEXT_PUBLIC_FIREBASE_PROJECT_ID
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_FIREBASE_API_KEY=$NEXT_PUBLIC_FIREBASE_API_KEY \
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=$NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN \
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=$NEXT_PUBLIC_FIREBASE_PROJECT_ID
RUN --mount=type=cache,target=/app/.next/cache \
    npm run build

# ---------- runner: the production image ----------
FROM base AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# Run as non-root; pre-create .next/cache so next/image can write its image cache
RUN groupadd -g 1001 app && useradd -u 1001 -g app -s /usr/sbin/nologin app \
 && mkdir -p .next/cache && chown app:app .next/cache
# Copy rarely-changing files first to maximize layer cache hits
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
USER app
EXPOSE 3000
CMD ["node", "server.js"]
```

**Vì sao viết như vậy:**

| Kỹ thuật | Lợi ích |
|---|---|
| Copy `package.json` + lockfile + `prisma/` trước code | Sửa code không làm chạy lại bước cài thư viện |
| `--mount=type=cache` cho `~/.npm` | Thư viện đã tải được dùng lại giữa các lần build |
| `--mount=type=cache` cho `.next/cache` | Next chỉ build lại phần thay đổi |
| `output: "standalone"` | Image chỉ chứa thư viện thật sự dùng: ~200–300MB thay vì >1GB |
| Target `migrate` lấy từ `deps` | Chạy migrate không cần đợi build Next |
| `HOSTNAME=0.0.0.0` | Thiếu thì server standalone có thể chỉ nghe trên hostname container → Nginx không gọi vào được |
| Tạo sẵn `.next/cache` thuộc user `app` | `next/image` ghi cache ảnh không bị lỗi quyền |
| User `app` (uid 1001) | Không chạy bằng root |

### 2.3 `.dockerignore`

```text
node_modules
.next
.git
.env*
!.env.example
docs
nginx
*.md
Dockerfile*
docker-compose*
```

Thiếu file này, mỗi lần build phải gửi hàng trăm MB vào Docker và có thể lộ `.env`.

### 2.4 Những bẫy hay gặp

1. **`NEXT_PUBLIC_*` bị đóng cứng lúc build.** Đổi biến môi trường lúc chạy container **không có tác dụng** với các biến này.
   - Build một image cho mỗi môi trường (staging, production), truyền qua `--build-arg`.
   - Biến bí mật (`DATABASE_URL`, `JWT_SECRET`, `UPLOADTHING_TOKEN`...) **không** đặt tên `NEXT_PUBLIC_` và **không** truyền bằng `--build-arg` — chỉ truyền lúc chạy qua `env_file`.
2. **Prisma trong bản standalone:** đôi khi Next không gom đủ file engine Prisma. Sau khi build, chạy thử image; nếu báo thiếu engine thì thêm `outputFileTracingIncludes` trong `next.config.ts` hoặc copy thêm `node_modules/.prisma` vào image.
3. **Node làm PID 1:** không tự xử lý tín hiệu tắt (SIGTERM) → container mất 10 giây mới tắt, request đang chạy bị cắt. Dùng `init: true` trong compose (mục 2.6).
4. **Image slim không có `curl` / `wget`:** healthcheck dùng chính `node` để gọi (mục 2.6).
5. **Cache của Next không dùng chung giữa các container.** Mỗi container `web` có cache riêng trong `.next/cache` (data cache, ISR, `unstable_cache`, `fetch` có cache). Gọi `revalidatePath` / `revalidateTag` ở container A thì container B **vẫn giữ dữ liệu cũ** → user F5 lúc thấy mới lúc thấy cũ.
   - App social phần lớn là trang động theo từng user (không cache) nên ít bị ảnh hưởng. **Quy tắc:** không dùng cache của Next cho dữ liệu thay đổi thường xuyên (feed, comment, thông báo).
   - Nếu cần cache dùng chung: cấu hình `cacheHandler` trỏ tới Redis (dùng thư viện cache handler cho Next có sẵn), kèm `cacheMaxMemorySize: 0` để tắt cache trong RAM của từng container.
6. **Deploy bản mới khi bản cũ còn chạy.** Lúc chuyển phiên bản, trình duyệt đang mở trang của bản cũ có thể gọi Server Action mà bản mới không còn → lỗi "Failed to find Server Action".
   - Đặt biến `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (chuỗi ngẫu nhiên base64, cố định giữa các lần deploy) trong `.env.production` để khóa mã hóa Server Action không đổi theo mỗi lần build.
   - Phía client bắt lỗi này và tự tải lại trang (`location.reload()`).
7. **IP thật của user:** sau Nginx, app chỉ thấy IP của Nginx. Nginx phải gửi `X-Forwarded-For` / `X-Real-IP` (đã có ở mục 2.7); nếu phía trước còn Cloudflare thì cấu hình thêm `set_real_ip_from`.

### 2.5 Route kiểm tra sức khỏe

```ts
// src/app/api/health/route.ts
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
```

Nếu `proxy.ts` có `matcher` loại `api` (như mẫu 1.5.2) thì route này không bị chuyển hướng sang trang login.

### 2.6 `docker-compose.prod.yml`

```yaml
x-app: &app
  env_file: .env.production
  init: true                    # forward SIGTERM so containers stop gracefully
  restart: unless-stopped
  logging:                      # without rotation, logs eventually fill the disk
    driver: json-file
    options: { max-size: "20m", max-file: "5" }

services:
  migrate:
    <<: *app
    image: registry.example.com/socially-migrate:${APP_VERSION}
    restart: "no"

  web:
    <<: *app
    image: registry.example.com/socially:${APP_VERSION}   # pull a prebuilt image, never build on the server
    depends_on:
      migrate: { condition: service_completed_successfully }
    environment:
      NODE_OPTIONS: --max-old-space-size=768             # ~75% of the memory limit below
    deploy:
      replicas: 2
      resources: { limits: { cpus: "1", memory: 1g } }
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 15s
      timeout: 3s
      retries: 3

  nginx:
    image: nginx:1.28-alpine
    ports: ["80:80", "443:443"]
    volumes:
      - ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro
      - ./certbot/conf:/etc/letsencrypt:ro
      - ./certbot/www:/var/www/certbot:ro
      - nginx_cache:/var/cache/nginx
    depends_on: [web]
    restart: unless-stopped
    logging:
      driver: json-file
      options: { max-size: "20m", max-file: "5" }

  certbot:
    image: certbot/certbot
    volumes:
      - ./certbot/conf:/etc/letsencrypt
      - ./certbot/www:/var/www/certbot
    # Try to renew every 12 hours; certbot only renews certs close to expiry
    entrypoint: /bin/sh -c "trap exit TERM; while :; do certbot renew --webroot -w /var/www/certbot; sleep 12h & wait $${!}; done"
    restart: unless-stopped

volumes:
  nginx_cache:
```

**Ghi chú:**

- **Không chạy migrate lúc app khởi động**: nhiều bản `web` chạy song song sẽ migrate chồng nhau → để service `migrate` chạy 1 lần rồi thoát.
- **Giới hạn RAM + `--max-old-space-size`**: Node không tự biết container bị giới hạn RAM; không đặt thì dễ bị hệ thống giết (OOM).
- Database ở production nên dùng dịch vụ quản lý (RDS, Neon, Supabase...). Tự host thì phải có volume + backup.

### 2.7 Cấu hình Nginx — `nginx/default.conf`

File này được mount vào `/etc/nginx/conf.d/`, nằm trong block `http` của Nginx nên khai báo được cả `upstream`, `map`, `limit_req_zone`, `proxy_cache_path`.

```nginx
# ---------- Shared settings (http context) ----------

# Docker's embedded DNS; re-resolve "web" so every replica is picked up after scaling/restarts
resolver 127.0.0.11 valid=10s ipv6=off;

upstream nextjs {
    zone nextjs 64k;
    # "resolve" (open-source nginx >= 1.27.3) load-balances across all "web" containers
    server web:3000 resolve;
    keepalive 32;
}

# Only send "Connection: upgrade" for WebSocket requests; otherwise keep upstream keep-alive
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      '';
}

# Basic rate limits per client IP
limit_req_zone $binary_remote_addr zone=general:10m rate=20r/s;
limit_req_zone $binary_remote_addr zone=auth:10m    rate=5r/m;

# Small disk cache for immutable Next.js build assets
proxy_cache_path /var/cache/nginx/next_static levels=1:2 keys_zone=next_static:10m
                 max_size=1g inactive=7d use_temp_path=off;

# Hide the nginx version in responses and error pages
server_tokens off;

# ---------- HTTP: ACME challenge + redirect to HTTPS ----------
server {
    listen 80;
    server_name example.com;

    # Let's Encrypt HTTP-01 challenge
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

# ---------- HTTPS ----------
server {
    listen 443 ssl;
    http2 on;
    server_name example.com;

    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_session_cache   shared:SSL:10m;
    ssl_session_timeout 1d;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Compression (brotli needs an extra module, gzip is built in)
    gzip on;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_vary on;
    gzip_types text/plain text/css application/javascript application/json
               application/xml image/svg+xml font/woff2;

    # Server Actions / form bodies; uploadthing uploads go straight to uploadthing, not through here
    client_max_body_size 10m;

    # Return 429 Too Many Requests instead of the default 503 when a rate limit is hit
    limit_req_status 429;

    # Common proxy settings, inherited by every location below
    proxy_http_version 1.1;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade           $http_upgrade;
    proxy_set_header Connection        $connection_upgrade;
    # Strip the header abused by CVE-2025-29927 (middleware bypass)
    proxy_set_header x-middleware-subrequest "";
    proxy_read_timeout 60s;

    # Hashed build assets never change: cache them in nginx and in browsers
    location /_next/static/ {
        # Note: add_header in a location replaces (does not merge) the server-level security
        # headers; fine for static assets, but repeat them here if a scanner requires it
        proxy_pass http://nextjs;
        proxy_cache next_static;
        proxy_cache_valid 200 7d;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header X-Cache-Status $upstream_cache_status;
        access_log off;
    }

    # Stricter limit for auth endpoints (brute-force protection); adjust paths to the app's routes
    location ~ ^/(api/auth|(vi|en)/login) {
        limit_req zone=auth burst=10 nodelay;
        proxy_pass http://nextjs;
    }

    location = /api/health {
        access_log off;
        proxy_pass http://nextjs;
    }

    location / {
        limit_req zone=general burst=40 nodelay;
        proxy_pass http://nextjs;
    }
}
```

**Giải thích các phần chính:**

| Phần | Tác dụng |
|---|---|
| `resolver` + `server web:3000 resolve` | Nginx tự lấy IP của **tất cả** container `web` và chia tải; scale hoặc restart container không cần reload Nginx. Cần Nginx ≥ 1.27.3 (image `nginx:1.28-alpine` đáp ứng) |
| `keepalive 32` + `map $connection_upgrade` | Giữ kết nối tới Next.js thay vì mở mới mỗi request → giảm độ trễ; vẫn hỗ trợ WebSocket nếu sau này cần |
| `proxy_set_header x-middleware-subrequest ""` | Xóa header dùng để tấn công vượt middleware |
| `location /_next/static/` + `proxy_cache` | File build có hash trong tên, không bao giờ đổi → Nginx trả thẳng từ cache, trình duyệt cache 1 năm |
| `limit_req` | Giới hạn số request mỗi IP; endpoint đăng nhập giới hạn chặt hơn để chống dò mật khẩu |
| `client_max_body_size 10m` | Giới hạn kích thước body gửi lên (Server Actions, form) |
| Security headers | HSTS (bắt buộc HTTPS), chống nhúng trang vào iframe lạ, chống đoán kiểu file |
| `server_tokens off` | Không lộ phiên bản Nginx |

**Lấy chứng chỉ HTTPS lần đầu** (trước khi bật block `server 443`, vì lúc này chưa có file chứng chỉ):

```bash
# 1. Temporarily start nginx with only the port-80 server block (comment out the 443 block)
docker compose -f docker-compose.prod.yml up -d nginx

# 2. Issue the certificate via the webroot challenge
docker compose -f docker-compose.prod.yml run --rm --entrypoint certbot certbot \
  certonly --webroot -w /var/www/certbot -d example.com --email admin@example.com --agree-tos --no-eff-email

# 3. Re-enable the 443 block and reload nginx
docker compose -f docker-compose.prod.yml exec nginx nginx -s reload
```

Certbot trong compose tự gia hạn chứng chỉ. Sau khi gia hạn cần reload Nginx để dùng chứng chỉ mới (VD cron trên server chạy `docker compose exec nginx nginx -s reload` mỗi ngày).

> Nếu dùng Cloudflare phía trước: có thể để Cloudflare lo HTTPS + cache, Nginx chỉ cần chứng chỉ Origin của Cloudflare; khi đó thêm `set_real_ip_from` với dải IP của Cloudflare và `real_ip_header CF-Connecting-IP;` để app thấy đúng IP người dùng.

### 2.8 Tăng tốc phía người dùng

- **CDN phía trước** (VD Cloudflare): file `/_next/static/*` đã có header cache vĩnh viễn → CDN phục vụ thay server.
- **Ảnh user upload**: phục vụ thẳng từ uploadthing / CDN, hạn chế để mỗi lượt xem đi qua Image Optimization của Next (tốn CPU, và là chỗ từng có lỗ hổng).
- **Nén** gzip ở Nginx (đã có trong `default.conf`).

### 2.9 Build trong CI và triển khai

```bash
TAG=$(git rev-parse --short HEAD)
REG=registry.example.com

# App image
docker buildx build --target runner \
  --build-arg NEXT_PUBLIC_APP_URL=https://example.com \
  --build-arg NEXT_PUBLIC_FIREBASE_API_KEY=... \
  --build-arg NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=... \
  --build-arg NEXT_PUBLIC_FIREBASE_PROJECT_ID=... \
  --cache-from type=registry,ref=$REG/socially:buildcache \
  --cache-to   type=registry,ref=$REG/socially:buildcache,mode=max \
  -t $REG/socially:$TAG --push .

# Migration image
docker buildx build --target migrate \
  --cache-from type=registry,ref=$REG/socially:buildcache \
  -t $REG/socially-migrate:$TAG --push .
```

Trên server:

```bash
APP_VERSION=<tag> docker compose -f docker-compose.prod.yml pull
APP_VERSION=<tag> docker compose -f docker-compose.prod.yml up -d
```

**Quy tắc:**

- Gắn tag image bằng **commit SHA**, không chỉ `latest` → biết bản nào đang chạy, quay lại chỉ cần đổi `APP_VERSION`.
- **Không build trên server production**: CI build và đẩy lên registry, server chỉ `pull` + `up`.
- Cố định phiên bản base image (`22.12.0`, tốt hơn nữa là theo digest) để mỗi lần build ra cùng kết quả.
- Trong CI chạy: `npm ci` → `npm run typecheck` → `npm run lint` → `npm audit --omit=dev --audit-level=high` → build image → quét image bằng Trivy → push.
- Bật Dependabot hoặc Renovate để tự tạo PR khi Next.js / thư viện có bản vá.

---

## Phần 3 — Trước khi dùng các file trên cho production

Các file trong tài liệu là **mẫu**, chưa build/chạy thử với source thật. Làm đủ 3 bước dưới đây rồi mới release.

### 3.1 Thay giá trị giữ chỗ

| File | Cần thay |
|---|---|
| `Dockerfile` | `NODE_VERSION` (cố định bản cụ thể); tên các biến `NEXT_PUBLIC_*` đúng với app |
| `next.config.ts` | Domain ảnh trong `remotePatterns` đúng với domain uploadthing app đang dùng |
| `src/proxy.ts` | `PROTECTED_PATHS`, tên cookie token, danh sách locale |
| `src/i18n/request.ts` | Đường dẫn tới thư mục `messages/` |
| `src/app/api/health/route.ts` | Đường dẫn import Prisma client (`@/lib/prisma`) |
| `docker-compose.prod.yml` | `registry.example.com`, `replicas`, giới hạn CPU/RAM theo server thật |
| `nginx/default.conf` | `example.com` → domain thật; đường dẫn đăng nhập trong `location ~ ^/(api/auth\|...)`; mức `limit_req` |
| `.env.production` | Đủ biến lúc chạy (`DATABASE_URL`, `JWT_SECRET`, `UPLOADTHING_TOKEN`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`...); trên server đặt quyền `chmod 600` |

### 3.2 Chạy thử trên máy / staging

- [ ] `docker buildx build --target runner .` thành công; image khoảng 200–300MB (`docker images`)
- [ ] Container chạy được, **Prisma kết nối DB được** (gọi `/api/health` trả `{ ok: true }`) — nếu báo thiếu engine Prisma: xem mục 2.4
- [ ] Ảnh qua `next/image` hiển thị, không có lỗi quyền ghi `.next/cache` trong log
- [ ] `docker compose -f docker-compose.prod.yml up -d`: `migrate` chạy xong và thoát code 0, `web` chuyển sang `healthy`
- [ ] `docker compose exec nginx nginx -t` báo cấu hình hợp lệ
- [ ] Với `replicas: 2`: tắt 1 container `web`, site vẫn chạy
- [ ] `docker compose stop web` tắt trong vài giây (không phải chờ 10 giây) → `init: true` hoạt động
- [ ] Gửi request có header `x-middleware-subrequest` vào trang cần đăng nhập → vẫn bị chuyển về login
- [ ] `curl -I https://<domain>/_next/static/...` hai lần: lần 2 có `X-Cache-Status: HIT`
- [ ] Gọi trang đăng nhập liên tục → bị trả `429` khi vượt giới hạn (`limit_req` hoạt động)
- [ ] Chạy hết checklist chức năng ở mục 1.6 trên staging
- [ ] Đổi biến `NEXT_PUBLIC_*` mà không build lại → xác nhận giá trị **không** đổi (để cả team hiểu bẫy ở mục 2.4)

### 3.3 Bảo mật và vận hành

- [ ] `npm audit --omit=dev --audit-level=high` sạch
- [ ] Quét image bằng Trivy, không còn lỗ hổng critical
- [ ] Kiểm tra HTTPS bằng SSL Labs (mục tiêu hạng A)
- [ ] Có backup DB tự động và **đã thử khôi phục** ít nhất 1 lần
- [ ] Có chỗ xem log (ít nhất `docker compose logs`) và cảnh báo khi container `unhealthy`
  - Lưu ý: Docker Compose thường **chỉ đánh dấu** `unhealthy`, không tự restart container → cần công cụ giám sát hoặc script kiểm tra
- [ ] Cân nhắc thêm Content-Security-Policy (CSP) — cần liệt kê đủ domain của Firebase, uploadthing nên làm và test riêng
- [ ] Ghi lại tag image đang chạy trên production để quay lại nhanh khi cần
