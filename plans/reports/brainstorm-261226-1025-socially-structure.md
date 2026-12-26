# Đề xuất cấu trúc Socially

## Hiện trạng

| Hạng mục | Socially | DevNewsly |
| --- | --- | --- |
| Module | Một package npm. `src/app` định tuyến và ghép trang, `src/features` chia theo tính năng, `src/components` chứa UI dùng chung, `src/server` chứa Prisma, xác thực và bộ phát sự kiện. Feed lấy dữ liệu từ `features/post/server/queries.ts`. Comment và reaction dùng chung quy tắc hiển thị bài viết từ `features/post/server/visibility.ts`. | Workspace pnpm với ba app trong `apps/` và bốn package trong `packages/`. Web dùng `apps/web/app`, `components`, `lib`. Admin chia tính năng ở `apps/admin/src/features`. Worker chia theo công việc ở `apps/worker/src/jobs`, `sources`, `email`. Các package `db`, `queue`, `ai`, `shared` có khai báo `exports` trong manifest để xác định phần dùng chung. |
| Khởi chạy | `package.json` chạy Next.js cho web. Docker chạy web bằng `node server.js` từ bản standalone và chạy Socket.IO bằng `node src/entrypoints/realtime.mjs` ở target riêng. `next.config.mjs` chuyển tiếp `/api/realtime/:path*`. Compose chạy thêm bước `prisma db push --skip-generate` trước web. | Web khởi chạy qua Next.js. Admin dùng Vite và `apps/admin/src/main.tsx` để gắn router. Worker có `apps/worker/src/main.ts` để đọc cấu hình, tạo kết nối và chạy hàng đợi. `apps/worker/tsup.config.ts` đóng gói worker và các lệnh vận hành. |
| Cấu hình | Next, TypeScript, npm lockfile và cấu hình Vercel nằm ở gốc. Web đọc các thiết lập dùng chung từ `src/server/config.ts` cùng một số biến đọc tại nơi sử dụng. Realtime tự đọc biến môi trường tại entrypoint. Prisma lấy schema từ `prisma/schema`. | `tsconfig.base.json`, `pnpm-workspace.yaml` và `turbo.json` quản lý cấu hình và lệnh chung. Mỗi app có cấu hình build riêng. `apps/worker/src/env.ts` kiểm tra biến bắt buộc và các nhóm cấu hình tùy chọn, với bộ biến riêng cho lệnh xử lý dữ liệu cũ. |
| Kiểm thử | Danh sách file theo dõi và `package.json` chưa cho thấy bộ test tự động hay lệnh `test`. Docker dùng `GET /api/tasks` để kiểm tra web còn phản hồi. | Vitest đặt nhiều test đơn vị cạnh mã nguồn. `apps/worker/test/pipeline.test.ts` có bộ dữ liệu mẫu và hỗ trợ kiểm thử tích hợp. `packages/db/src/schema.test.ts` kiểm tra schema. Web và admin có Playwright trong `e2e/`. CI khởi động PostgreSQL và Redis, chuẩn bị database test rồi chạy Vitest. Một số bộ test chạy từng file để tránh ghi đè dữ liệu dùng chung. |

Các điểm cần dựa vào mã hiện tại khi lên kế hoạch:

- `docs/project-structure.md` mô tả `realtime.ts` và một image dùng chung. `docker/Dockerfile` thực tế dùng `realtime.mjs` và build các target `runner`, `realtime`, `deps` cho các image trong Compose. Cập nhật tài liệu theo cách vận hành thực tế khi triển khai refactor.
- `src/server/config.ts` kiểm tra chuỗi thời hạn đăng nhập bằng biểu thức chính quy và kiểm tra số nguyên dương. `src/entrypoints/realtime.mjs` dùng `parseInt` rồi kiểm tra kết quả. Hai nơi có thể chấp nhận đầu vào khác nhau. Việc gom cấu hình cần giữ cách đọc hiện tại của từng tiến trình, kể cả giá trị mặc định và thời điểm báo lỗi.
- `src/lib/storage.ts` đọc `UPLOAD_DIR`, còn các handler upload đang đọc và ghi dưới `public/uploads`. Compose cũng gắn thư mục này vào container web. Xác định đường dẫn theo từng luồng trước khi dời helper. Đổi thư mục lưu có thể làm ảnh đã tải lên mất khả năng truy cập.

## Phạm vi đề xuất

- **Kết quả** — cấu trúc theo tính năng với ranh giới rõ giữa điểm vào của Next.js, nghiệp vụ, phần dùng chung và tiến trình realtime.
- **Ràng buộc** — giữ URL, phương thức HTTP, dữ liệu trả về, mã trạng thái, cookie, hành vi phân quyền, Server Actions, đường dẫn ảnh, tên sự kiện socket, cấu hình và dữ liệu hiện có.
- **Ngoài phạm vi** — nâng cấp framework, đổi package manager, ORM hoặc cơ chế xác thực, đổi schema và quy trình triển khai, thêm app hay tính năng.
- **Tiêu chí nghiệm thu khi triển khai** — ghi nhận kết quả trước khi di chuyển mã rồi đối chiếu sau refactor. Chạy lint, kiểm tra kiểu và build, khởi động web và realtime bằng lệnh hiện có, kiểm tra các route locale, đăng nhập và chuyển hướng, feed theo quyền xem, đăng bài và tải ảnh, comment/reaction, thông báo qua socket, và `GET/POST/DELETE /api/tasks`. Kiểm tra socket đi qua rewrite, nhận đúng sự kiện trong room của tài khoản, từ chối phiên không hợp lệ và ngắt phiên hết hạn. Dùng PostgreSQL, Redis và thư mục upload dành riêng cho test.

## Các phương án

| Phương án | Giả định | Rủi ro đầu tiên | Công sức tương đối |
| --- | --- | --- | --- |
| Giữ một package, làm rõ ranh giới tính năng | Web và realtime tiếp tục dùng chung chu kỳ phát hành. | Import xuyên tính năng và quy tắc client/server vẫn cần được kiểm soát trong cùng package. | Thấp đến vừa |
| Tách web và realtime thành hai app trong workspace | Hai tiến trình cần sở hữu dependency, build hoặc phát hành riêng. | Các đường dẫn build, Next standalone, Docker và cách chia sẻ cấu hình phải được kiểm chứng sớm. | Vừa đến cao |
| Áp dụng đầy đủ `apps/*` và `packages/*` như DevNewsly | Có nhiều app cùng dùng các thư viện nội bộ với ranh giới ổn định. | Các package dùng chung dễ buộc mã phụ thuộc Next.js và mã Node độc lập phải đi qua cùng một API nội bộ. Chi phí đổi công cụ và triển khai tăng ngay từ đầu. | Cao |

## Cấu trúc đích đề xuất

Giữ một package npm và hai tiến trình. Áp dụng nguyên tắc của DevNewsly về điểm vào rõ ràng, phần xuất công khai có chủ đích và test theo từng cấp. Ranh giới nằm ngay trong thư mục hiện tại nên có thể cải thiện từng luồng mà ít tác động đến build và triển khai.

```text
src/
  app/                     # Route, layout và handler Next.js tại đường dẫn hiện có
  features/
    auth/
    post/
      actions.ts           # Điểm vào Server Actions cho UI
      components/
      server/              # Query, quyền xem, nghiệp vụ cần tách
      post.types.ts
    comment/
    reaction/
    user/
    friends/
    follow/
    notification/
    media/
  components/
    ui/
    layout/
    providers/
  server/                  # Prisma, xác thực, cấu hình web, bộ phát sự kiện
  entrypoints/
    realtime.mjs           # Điểm khởi chạy Node độc lập
  i18n/
  lib/                     # Tiện ích dùng chung có phạm vi rõ
  middleware.ts
tests/
  integration/             # PostgreSQL, Redis, API và socket
  e2e/                     # Luồng người dùng qua trình duyệt
prisma/schema/
messages/
public/
docker/
```

- **Module** — giữ feed trong `post` vì truy vấn hiện tại đã ở đó. Để route ghép trang và xử lý phần giao tiếp HTTP, còn nghiệp vụ có nhiều nơi gọi hoặc đủ phức tạp thì đặt gần tính năng sở hữu nó. Chẳng hạn, `post/server/visibility.ts` vẫn là nơi sở hữu quy tắc hiển thị mà comment và reaction dùng. Chỉ tạo điểm xuất riêng cho phần có bên gọi thực sự, và tách phần client khỏi query hoặc dịch vụ chỉ chạy trên server. Giữ `revalidatePath`, đọc cookie và các phần gắn với Next ở điểm vào phù hợp, đồng thời giữ thứ tự kiểm tra quyền, ghi dữ liệu và tác dụng phụ khi tách hàm.
- **Khởi chạy** — giữ App Router, `middleware.ts`, entrypoint `.mjs`, rewrite realtime, Docker targets và các lệnh npm hiện tại. Socket.IO đã chạy độc lập bằng Node nên chưa có nhu cầu thêm trình đóng gói hay workspace. Giữ điểm phát Redis ở phía web và điểm nhận kết nối ở tiến trình realtime.
- **Cấu hình** — học cách mô tả và kiểm tra biến theo từng tiến trình. Dùng `.env.example` để mô tả các biến đã hỗ trợ, đồng thời ghi rõ biến nào được đọc khi build như đích rewrite trong Docker, biến nào được đọc khi chạy. Giữ module `server-only` của web ngoài đường import của Node. Chỉ chia sẻ bộ đọc cấu hình khi có cùng quy tắc và có test đối chiếu.
- **Test** — đề xuất Vitest cho test đơn vị đặt cạnh mã nguồn, bắt đầu từ quy tắc hiển thị bài viết và cách đọc cấu hình. Đặt test có dịch vụ thật ở `tests/integration` và Playwright ở `tests/e2e`. Ưu tiên chạy test đơn vị mà không cần dịch vụ, dùng dữ liệu mẫu riêng cho tích hợp và chỉ chạy tuần tự khi các file thực sự chia sẻ trạng thái. Với những luồng sắp di chuyển, ghi nhận hành vi trước để có mẫu đối chiếu sau.

### Biến môi trường

`.env.example` hiện có 6 biến được khai báo và một ví dụ `REALTIME_ORIGINS` dạng chú thích. Mã nguồn và Docker có thêm các thiết lập đã được hỗ trợ. DevNewsly có nhiều app, tích hợp ngoài và kịch bản triển khai hơn, nên số lượng biến của dự án đó không phải tiêu chí cho Socially.

| Nhóm | Biến | Đề xuất cho cấu hình đích |
| --- | --- | --- |
| Database và đăng nhập | `POSTGRES_PASSWORD`, `DATABASE_URL`, `JWT_SECRET` | Giữ trong mẫu. Ghi rõ `DATABASE_URL` trong mẫu dành cho chạy trên máy, Compose cấp URL nội bộ cho container. Web và realtime dùng cùng `JWT_SECRET`. |
| Google OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_URL` | Giữ trong mẫu và nhóm cùng nhau để dễ tìm khi cấu hình đăng nhập Google. |
| Thời hạn phiên | `ACCESS_TOKEN_DURATION`, `REFRESH_TOKEN_DURATION` | Thêm dưới dạng chú thích với đơn vị giây, mặc định lần lượt `3600` và `604800`. Compose chuyển biến access token sang cả hai luồng qua môi trường web và service realtime. |
| Kết nối realtime | `REALTIME_ENABLED`, `REDIS_URL`, `REALTIME_ORIGINS`, `REALTIME_INTERNAL_ORIGIN` | Mô tả chế độ chạy trực tiếp và Compose. Compose bật realtime cho web và cấp Redis nội bộ. `REALTIME_ORIGINS` là danh sách origin trình duyệt cách nhau bằng dấu phẩy. Đích rewrite mặc định là `http://127.0.0.1:4000` khi chạy trực tiếp, còn Dockerfile đặt `http://realtime:4000` khi build web. Đổi biến trong môi trường của container đang chạy không thay đổi rewrite đã build. |
| Tùy chọn Compose | `APP_PORT`, `POSTGRES_DB` | Ghi dưới dạng chú thích cho người cần ghi đè, mặc định `3000` và `socially`. |
| Biến theo tiến trình | `PORT`, `HOSTNAME`, `NODE_ENV`, `WATCHPACK_POLLING`, `NEXT_TELEMETRY_DISABLED` | Giữ nơi Dockerfile hoặc Compose đang quản lý. Có thể ghi `PORT` và `HOSTNAME` trong hướng dẫn chạy realtime trực tiếp. |
| Lưu trữ | `UPLOAD_DIR` | Ghi rõ biến này áp dụng cho helper lưu trữ. API upload hiện dùng `public/uploads`, nên chưa đưa biến này vào mẫu với ý nghĩa cấu hình chung cho upload. |

Giữ một `.env.example`, chia thành nhóm và dùng chú thích cho tùy chọn đã có mặc định. Chỉ tách mẫu theo môi trường khi cách triển khai thực tế cần các bộ biến khác nhau. Ở bước phân tích, các file env và cách nạp biến được giữ nguyên.

## Câu hỏi còn mở

Không có câu hỏi chặn đề xuất. Phương án dựa trên giả định Socially tiếp tục phát hành web và realtime cùng nhau. Báo cáo dựa trên kiểm tra mã và cấu hình của hai dự án. Chưa chạy ứng dụng hoặc kiểm tra hành vi thực tế.
