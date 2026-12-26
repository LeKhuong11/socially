# Cấu trúc Socially

Socially dùng một package npm. Next.js chạy web, API và Server Actions. Tiến trình Node riêng giữ kết nối Socket.IO. PostgreSQL lưu dữ liệu và Redis truyền sự kiện giữa web và Socket.IO.

## Mã nguồn

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `src/app/` | Route, layout, Server Components ghép trang và handler HTTP của Next.js |
| `src/features/` | UI, Server Actions, validation, truy vấn và nghiệp vụ theo tính năng |
| `src/components/` | UI dùng chung, layout và providers |
| `src/server/` | Prisma, phiên đăng nhập, cấu hình web và bộ phát sự kiện Redis |
| `src/entrypoints/realtime.mjs` | Khởi động Socket.IO, kiểm tra phiên và kết nối Redis |
| `src/i18n/`, `messages/`, `src/middleware.ts` | Cấu hình ngôn ngữ, bản dịch và định tuyến |
| `prisma/schema/` | Schema chia theo nhóm dữ liệu, được Prisma đọc từ đường dẫn khai báo trong `package.json` |

Route có thể ghép UI và gọi truy vấn trong các tính năng. Component chỉ dùng trong một route có thể đặt cạnh route đó khi cần tách file. UI dùng ở nhiều tính năng đặt trong `src/components/`, còn UI gắn với nghiệp vụ đặt trong tính năng sở hữu nó.

Server Actions giữ phần gắn với Next.js, gồm đọc phiên đăng nhập và gọi `revalidatePath`. Nghiệp vụ ghi có nhiều bước nằm trong `server/` của tính năng. Ví dụ, comment và reaction gọi transaction riêng, cả hai dùng điều kiện xem bài từ `features/post/server/visibility.ts`. Chỉ mở điểm xuất chung khi cần chia sẻ một nhóm hàm ổn định.

## Upload ảnh

`POST /api/upload` xác thực người dùng, giới hạn kích thước, chuyển ảnh sang WebP và lưu metadata bằng Prisma. `GET /api/upload/[name]` đọc ảnh theo tên. Hai route dùng module storage của tính năng media, trỏ tới `public/uploads`. Compose gắn thư mục này vào container web. `UPLOAD_DIR` thuộc helper trong `src/lib/storage.ts` và có đường dẫn riêng.

## Khởi chạy và cấu hình

| Tiến trình | Cách chạy trong Docker |
| --- | --- |
| Web | Target `runner` lấy bản build Next.js standalone và chạy `node server.js` |
| Realtime | Target `realtime` chạy `node src/entrypoints/realtime.mjs` |
| Schema | Target `deps` chạy `prisma db push --skip-generate` trước khi web khởi động |

Next.js chuyển tiếp `/api/realtime` tới Socket.IO. Dockerfile đặt đích chuyển tiếp cho bản standalone lúc build. Compose phát triển dùng `next dev` trong container web, nên đặt `REALTIME_INTERNAL_ORIGIN=http://realtime:4000` trong `.env` khi dùng realtime với hot reload. Xem [README](../README.md) cho lệnh chạy và các biến môi trường.

## Kiểm thử

Chạy `npm test` để kiểm tra điều kiện xem bài và thao tác lưu trữ ảnh. Các test đơn vị đặt cạnh mã nguồn. Khi thêm kiểm thử với PostgreSQL hay Redis thật, dùng dữ liệu và dịch vụ dành riêng cho test.
