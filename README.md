# Socially

Socially là ứng dụng mạng xã hội sử dụng Next.js App Router. Người dùng có thể chia sẻ bài viết, tương tác và theo dõi nhau. Dữ liệu lưu trong PostgreSQL local chạy bằng Docker.

## Công nghệ

- Next.js 15, React 19 và TypeScript.
- Tailwind CSS, Radix UI và next-themes cho giao diện.
- Prisma và PostgreSQL cho dữ liệu, Redis và Socket.IO cho realtime.
- JWT và bcryptjs cho đăng nhập bằng mật khẩu.
- next-intl cho tiếng Việt và tiếng Anh.

## Chức năng hiện tại

- Đăng ký và đăng nhập bằng email, mật khẩu.
- Xem bảng tin, tạo bài viết kèm ảnh, xóa bài viết của mình.
- Thích, bỏ thích và bình luận bài viết.
- Xem hồ sơ, bài viết và bài viết đã thích.
- Cập nhật thông tin hồ sơ.
- Theo dõi, bỏ theo dõi và gợi ý người dùng.
- Xem thông báo tương tác và đánh dấu đã đọc.
- Nhận lời mời kết bạn và số thông báo chưa đọc theo thời gian thực.
- Nhắn tin riêng hoặc theo nhóm, gửi emoji và nhãn dán, thả reaction và đổi màu hội thoại.
- Chuyển ngôn ngữ Việt/Anh và giao diện sáng/tối.

Đăng nhập Google cần cấu hình OAuth. Ảnh tải lên được lưu trên ổ đĩa. API mẫu `/api/tasks` lưu dữ liệu trong bộ nhớ, dữ liệu mất khi app khởi động lại.

## Cấu trúc dự án

| Đường dẫn | Nội dung |
|---|---|
| `src/app` | Trang, layout và API route |
| `src/app/[locale]` | Trang theo ngôn ngữ |
| `src/features` | Các tính năng auth, user, post, comment, reaction, follow và notification |
| `src/features/*/server` | Truy vấn chỉ chạy phía server |
| `src/components` | UI dùng chung, layout và providers |
| `src/server/db.ts` | Prisma client dùng chung |
| `src/server/auth.ts` | Cookie và xác minh phiên đăng nhập |
| `src/entrypoints/realtime.mjs` | Tiến trình Node chạy Socket.IO |
| `prisma/schema/` | Schema Prisma chia theo nhóm tài khoản, quan hệ xã hội, bài viết, nhóm, tin nhắn và thông báo |
| `messages` | Bản dịch Việt/Anh |
| `public` | Tài nguyên tĩnh |
| `docker` | Dockerfile và các file Compose |
| `docker-start-wsl.sh` | Khởi tạo môi trường và lệnh boot |
| `.env.example` | Mẫu biến môi trường |

## Chạy sau khi clone

Cần Git, Docker Engine hoặc Docker Desktop có Docker Compose v2 trở lên. Trên Windows, bật Docker Desktop và tích hợp WSL với Ubuntu. Script cần Bash và OpenSSL.

Clone repository rồi mở terminal WSL hoặc Linux tại thư mục chứa `package.json`.

```bash
bash docker-start-wsl.sh
boot
```

Lần đầu, script tạo `.env`, sinh mật khẩu PostgreSQL và khóa JWT. Compose chạy bước đồng bộ schema trước khi khởi động web. Web chạy bản Next.js standalone bằng `node server.js` và chuyển tiếp kết nối `/api/realtime` sang tiến trình Socket.IO. Redis truyền sự kiện giữa hai tiến trình.

Mở http://localhost:3000 và đăng ký tài khoản. Database mới ban đầu trống.

Những lần sau, `boot` dùng image có sẵn. Khi sửa source, dependency, Dockerfile hoặc biến `NEXT_PUBLIC_*`, build lại.

```bash
boot --build
```

Có thể chạy trực tiếp một lệnh.

```bash
bash docker-start-wsl.sh boot
bash docker-start-wsl.sh boot --build
```

Gõ `exit` để thoát shell của script. Container vẫn chạy nền.

## Biến môi trường

File `.env` nằm tại gốc dự án và được Git bỏ qua.

| Biến | Mục đích |
|---|---|
| `POSTGRES_PASSWORD` | Mật khẩu PostgreSQL, script sinh lần đầu |
| `DATABASE_URL` | Kết nối khi chạy Next.js hoặc Prisma trực tiếp trên máy |
| `JWT_SECRET` | Khóa ký token dùng chung giữa web và realtime, script sinh lần đầu |
| `ACCESS_TOKEN_DURATION`, `REFRESH_TOKEN_DURATION` | Thời hạn token tính bằng giây, mặc định 3600 và 604800 |
| `APP_PORT`, `POSTGRES_DB` | Cổng web và tên database trong Compose, mặc định 3000 và `socially` |
| `REALTIME_ENABLED`, `REDIS_URL` | Bật bộ phát sự kiện của web và địa chỉ Redis. Compose bật bộ phát và cấp URL Redis nội bộ |
| `REALTIME_ORIGINS` | Các origin trình duyệt, cách nhau bằng dấu phẩy. Compose mặc định dùng localhost và 127.0.0.1 với `APP_PORT` |
| `REALTIME_INTERNAL_ORIGIN` | Đích chuyển tiếp của Next.js, mặc định `http://127.0.0.1:4000`. Dockerfile đặt `http://realtime:4000` khi build |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_URL` | Cấu hình đăng nhập Google. Đặt `NEXTAUTH_URL` theo địa chỉ web người dùng truy cập |

Khi chạy Next.js trực tiếp, luồng web có thể chạy với realtime tắt. Khi chạy đủ hai tiến trình, web và Socket.IO phải kết nối cùng Redis và dùng cùng khóa JWT. Đặt `REALTIME_ORIGINS` nếu truy cập qua tên miền hoặc proxy. Thay đổi đích chuyển tiếp của bản standalone cần build lại web.

Nếu tự sao chép `.env.example` thành `.env`, cần điền mật khẩu, khóa JWT và thay `YOUR_POSTGRES_PASSWORD` trong URL. Script chỉ tự sinh cấu hình khi chưa có `.env`.

## Database local

| Thuộc tính | Giá trị |
|---|---|
| Host từ máy | `127.0.0.1` |
| Port | `5432` |
| Database | `socially` |
| Username | `socially` |
| Password | Giá trị `POSTGRES_PASSWORD` trong `.env` |
| SSL local | Tắt |

Trong Docker, Compose cấp URL dùng host `db:5432`. Cổng PostgreSQL chỉ mở trên localhost.

Service `schema` chạy SQL bổ sung cột nhận diện lượt gửi cho tin nhắn cũ, đồng bộ bảng bằng `prisma db push --skip-generate`, rồi nạp bộ nhãn dán mặc định. `Exited (0)` nghĩa là thành công. Hai file SQL có thể chạy lại. Dự án hiện quản lý schema bằng `db push`.

Dữ liệu lưu trong volume `socially_postgres`. Lệnh `down` giữ dữ liệu. Lệnh `down -v` xóa volume và dữ liệu. Dữ liệu từ Vercel cũ cần xuất và nhập riêng nếu muốn sử dụng lại.

## Lệnh Docker thường dùng

Chạy từ thư mục gốc.

```bash
# Chạy bằng image hiện có
docker compose --env-file .env -f docker/docker-compose.yml up -d --wait

# Build lại và chạy
docker compose --env-file .env -f docker/docker-compose.yml up --build -d --wait

# Xem trạng thái và log
docker compose --env-file .env -f docker/docker-compose.yml ps -a
docker compose --env-file .env -f docker/docker-compose.yml logs -f app
docker compose --env-file .env -f docker/docker-compose.yml logs schema

# Đồng bộ bảng sau khi sửa Prisma schema
docker compose --env-file .env -f docker/docker-compose.yml run --rm schema

# Dừng container, giữ dữ liệu
docker compose --env-file .env -f docker/docker-compose.yml down
```

## Development với hot reload

Chuẩn bị `.env` bằng script ở trên. Dừng production trước để giải phóng cổng 3000.

```bash
docker compose --env-file .env -f docker/docker-compose.yml down
docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.dev.yml up --build -d --wait
```

Source được mount vào container và tự tải lại khi chỉnh sửa. Dependencies và thư mục `.next` nằm trong volume riêng. Khi thay đổi dependencies, build và tạo lại volume ẩn danh của app.

Để dùng realtime với hot reload, đặt `REALTIME_INTERNAL_ORIGIN=http://realtime:4000` trong `.env` trước khi khởi động. Web dev chạy trong container riêng nên cần dùng tên service `realtime` để kết nối.

```bash
docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.dev.yml up --build --force-recreate --renew-anon-volumes -d --wait app
```

Dừng development.

```bash
docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.dev.yml down
```

## Chạy Next.js trực tiếp trên máy

Cần Node.js 22 và npm. Chuẩn bị `.env` bằng script như trên rồi chạy PostgreSQL và tạo bảng.

```bash
docker compose --env-file .env -f docker/docker-compose.yml up -d --wait db
docker compose --env-file .env -f docker/docker-compose.yml run --rm schema
npm ci
npm run dev
```

`DATABASE_URL` phải dùng host `127.0.0.1` và mật khẩu khớp `POSTGRES_PASSWORD`. Nếu đang chạy app Docker, dừng app để giải phóng cổng bằng `docker compose --env-file .env -f docker/docker-compose.yml stop app`.

`npm ci` tự chạy `prisma generate`. Các lệnh kiểm tra và build.

```bash
npm test
npm run lint
npm run build
npm start
```

`npm test` chạy test đơn vị mà không cần PostgreSQL hoặc Redis. Đặt `CHAT_INTEGRATION_DATABASE_URL` trỏ tới database PostgreSQL thử nghiệm đã có schema để chạy thêm các ca tích hợp chat.

## Deploy lên Vercel qua Git

Docker Compose dùng PostgreSQL local. Vercel dùng PostgreSQL cloud được cấu hình riêng bằng biến môi trường của project.

1. Kết nối repository Git với project trên Vercel.
2. Trong Settings → Environment Variables, đặt `DATABASE_URL` bằng URL PostgreSQL cloud cho Production. Nếu dùng Neon, lấy URL pooled dành cho ứng dụng từ dashboard Neon.
4. Với Preview, dùng database thử nghiệm riêng và cấu hình các biến cho môi trường Preview.
5. Redeploy sau khi cập nhật biến môi trường.

`vercel.json` cấu hình tạo lại Prisma Client trước mỗi lần build để client khớp schema khi Vercel tái sử dụng cache dependencies. App đọc `DATABASE_URL` từ môi trường chạy trên Vercel. Host `127.0.0.1` dành cho máy local, còn host `db` dành cho Docker Compose.

Schema hiện dùng UUID v7. Nếu database cũ dùng CUID, cần migration chuyển ID và khóa ngoại trước khi triển khai phiên bản này. Với database cloud mới, chạy lệnh sau tại máy có npm dependencies, với `DATABASE_URL` trỏ tới database trống cần tạo bảng.

```bash
npx prisma db execute --schema prisma/schema --file prisma/chat-message-client-id.sql
npx prisma db push --skip-generate
npx prisma db execute --schema prisma/schema --file prisma/chat-stickers.sql
```

Kiểm tra đúng database đích trước khi đồng bộ. Khi dịch vụ cung cấp URL pooled và direct riêng, dùng URL direct cho thao tác đồng bộ schema. Build trên Vercel chỉ tạo Prisma Client và build Next.js. Service `schema` trong Compose đồng bộ database Docker local.

## Các phần cần hoàn thiện


Middleware dùng sự tồn tại của cookie để điều hướng trang. Các thao tác dữ liệu cần xác minh token và quyền truy cập ở server.

## Local image storage

Uploads accept JPEG, PNG and WebP up to 4 MiB. The server converts images to WebP and stores them in `public/uploads/`. Docker Compose mounts the project uploads directory into the container. PostgreSQL stores image metadata. This storage requires a persistent writable filesystem.

## Google OAuth

Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the server environment. Set NEXTAUTH_URL to the public origin and register its /api/auth/callback/google URL as an authorized redirect URI in Google Cloud. Local callback: http://localhost:3000/api/auth/callback/google. JWT_SECRET signs the session.
