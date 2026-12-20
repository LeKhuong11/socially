# Socially

Socially là ứng dụng mạng xã hội sử dụng Next.js App Router. Người dùng có thể chia sẻ bài viết, tương tác và theo dõi nhau. Dữ liệu lưu trong PostgreSQL local chạy bằng Docker.

## Công nghệ

- Next.js 14, React 18 và TypeScript.
- Tailwind CSS, Radix UI và next-themes cho giao diện.
- Prisma và PostgreSQL cho dữ liệu.
- JWT và bcryptjs cho đăng nhập bằng mật khẩu.
- Firebase Authentication cho Google, UploadThing cho tải ảnh.
- next-intl cho tiếng Việt và tiếng Anh.

## Chức năng hiện tại

- Đăng ký và đăng nhập bằng email, mật khẩu.
- Tích hợp đăng nhập Google qua Firebase.
- Xem bảng tin, tạo bài viết kèm ảnh, xóa bài viết của mình.
- Thích, bỏ thích và bình luận bài viết.
- Xem hồ sơ, bài viết và bài viết đã thích.
- Cập nhật thông tin hồ sơ.
- Theo dõi, bỏ theo dõi và gợi ý người dùng.
- Xem thông báo tương tác và đánh dấu đã đọc.
- Chuyển ngôn ngữ Việt/Anh và giao diện sáng/tối.

Google và tải ảnh cần cấu hình dịch vụ tương ứng. API mẫu `/api/tasks` lưu dữ liệu trong bộ nhớ, dữ liệu mất khi app khởi động lại.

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
| `src/features/auth/firebase.ts` | Cấu hình Firebase |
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

Lần đầu, script tạo `.env`, sinh mật khẩu PostgreSQL và khóa JWT. Compose build image khi chưa có, chạy PostgreSQL, tạo bảng bằng Prisma rồi khởi động app.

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
| `JWT_SECRET` | Khóa ký token, script sinh lần đầu |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `NEXT_PUBLIC_FIRENBASE_PROJECT_ID` | Firebase project ID, giữ đúng tên FIRENBASE trong code |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase app ID |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Measurement ID nếu có |

Để dùng Google, điền cấu hình Firebase, bật Google trong Firebase Authentication và cho phép domain `localhost`. Điền `UPLOADTHING_TOKEN` để tải ảnh. Chạy `boot --build` sau khi sửa cấu hình Firebase vì các biến public được đưa vào mã trình duyệt lúc build.

Có thể đặt `APP_PORT=3001` trong `.env` để đổi cổng web. Hai biến tùy chọn `ACCESS_TOKEN_DURATION` và `REFRESH_TOKEN_DURATION` tính bằng giây, mặc định là 3600 và 604800.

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

Service `schema` chạy `prisma db push --skip-generate` để đồng bộ bảng rồi thoát. `Exited (0)` nghĩa là thành công. Các bảng nằm trong schema `public`. Dự án hiện dùng đồng bộ schema trực tiếp, chưa có lịch sử migration.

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
npm run lint
npm run build
npm start
```

## Deploy lên Vercel qua Git

Docker Compose dùng PostgreSQL local. Vercel dùng PostgreSQL cloud được cấu hình riêng bằng biến môi trường của project.

1. Kết nối repository Git với project trên Vercel.
2. Trong Settings → Environment Variables, đặt `DATABASE_URL` bằng URL PostgreSQL cloud cho Production. Nếu dùng Neon, lấy URL pooled dành cho ứng dụng từ dashboard Neon.
3. Đặt `JWT_SECRET` riêng cho production cùng `UPLOADTHING_TOKEN` và các biến Firebase ở bảng trên.
4. Với Preview, dùng database thử nghiệm riêng và cấu hình các biến cho môi trường Preview.
5. Redeploy sau khi cập nhật biến môi trường.

`vercel.json` cấu hình tạo lại Prisma Client trước mỗi lần build để client khớp schema khi Vercel tái sử dụng cache dependencies. App đọc `DATABASE_URL` từ môi trường chạy trên Vercel. Host `127.0.0.1` dành cho máy local, còn host `db` dành cho Docker Compose.

Schema hiện dùng UUID v7. Nếu database cũ dùng CUID, cần migration chuyển ID và khóa ngoại trước khi triển khai phiên bản này. Với database cloud mới, chạy lệnh sau tại máy có npm dependencies, với `DATABASE_URL` trỏ tới database trống cần tạo bảng.

```bash
npx prisma db push --skip-generate
```

Kiểm tra đúng database đích trước khi đồng bộ. Khi dịch vụ cung cấp URL pooled và direct riêng, dùng URL direct cho thao tác đồng bộ schema. Build trên Vercel chỉ tạo Prisma Client và build Next.js. Service `schema` trong Compose đồng bộ database Docker local.

## Các phần cần hoàn thiện

Luồng Google hiện nhận thông tin từ client và cần bổ sung xác minh Firebase ID token ở server. UploadThing đang dùng ID giả ở bước xác thực. Cần hoàn thiện hai luồng xác thực này trước khi cung cấp công khai.

Middleware dùng sự tồn tại của cookie để điều hướng trang. Các thao tác dữ liệu cần xác minh token và quyền truy cập ở server.

## Local image storage

Uploads accept JPEG, PNG and WebP up to 4 MiB. The server converts images to WebP and stores them in `public/uploads/`. Docker Compose mounts the project uploads directory into the container. PostgreSQL stores image metadata. This storage requires a persistent writable filesystem.
