# Quy tắc dự án Socially

## Quy tắc áp dụng

Các quy tắc dưới đây dựa trên mã đang có. Khi tài liệu thiết kế và mã khác nhau, kiểm tra mã và cấu hình đang chạy trước khi dùng một mẫu cho task. Realtime qua Socket.IO và TanStack Query trong [tài liệu cấu trúc](docs/project-structure.md) là hướng thiết kế chưa được triển khai trong mã hiện tại.

### Cấu trúc và trách nhiệm

| Vị trí | Trách nhiệm và ví dụ |
| --- | --- |
| `src/app/[locale]/` | Điểm vào App Router. `(auth)` và `(main)` nhóm các trang theo layout. Trang feed gọi hàm đọc dữ liệu và ghép UI trong [page.tsx](src/app/%5Blocale%5D/%28main%29/page.tsx). |
| `src/app/api/` | Route Handler theo giao thức HTTP. Xem [upload](src/app/api/upload/route.ts) và [NextAuth](src/app/api/auth/%5B...nextauth%5D/route.ts). |
| `src/features/<feature>/` | Gom theo nghiệp vụ như `post`, `comment`, `reaction`, `follow`, `user`. Đặt UI riêng trong `components/`, Server Actions trong `actions.ts`, hàm đọc và nghiệp vụ chỉ chạy trên server trong `server/`. Xem [post](src/features/post). |
| `src/components/` | `ui/` chứa thành phần UI dùng chung, `layout/` chứa khung trang, `providers/` cấp trạng thái hoặc cấu hình dùng chung. Giữ UI cơ bản độc lập với nghiệp vụ. |
| `src/server/`, `src/lib/` | Hạ tầng server như [Prisma client](src/server/db.ts) và [phiên đăng nhập](src/server/auth.ts) ở `server/`. Tiện ích ở `lib/`. Kiểm tra từng module trước khi dùng ở client vì `lib/` cũng có [mã lưu file](src/lib/storage.ts) chỉ chạy trên server. |
| `src/i18n/`, `messages/`, `prisma/schema/` | Cấu hình locale, bản dịch và các file schema Prisma theo nhóm dữ liệu. `package.json` trỏ Prisma tới `prisma/schema/`. |

- Giữ trang tập trung vào lấy dữ liệu và ghép UI. Giữ quyền truy cập, quy tắc nghiệp vụ và thao tác ghi ở server. Có thể đặt nghiệp vụ trực tiếp trong action như hiện tại. Tách hàm theo trách nhiệm khi có logic lặp hoặc nhiều nơi cùng cần dùng.
- Import trực tiếp từ module sở hữu logic và giữ hướng phụ thuộc dễ theo dõi. Dùng lại quy tắc truy cập, chẳng hạn [`visiblePosts`](src/features/post/server/visibility.ts) được dùng ở feed, profile, bình luận và lượt thích. Tránh phụ thuộc vòng và tránh kéo code server vào client.

### Đặt tên và viết TypeScript

- Tên file và thư mục dùng chữ thường, phân tách từ bằng dấu gạch ngang như `post-card.tsx`. Theo tên đặc biệt của Next.js như `page.tsx`, `layout.tsx`, `route.ts` và `[username]`. Giữ hậu tố theo vai trò khi có mẫu gần nhất, như `signin.schema.ts`, `profile.queries.ts` và `social-shell.module.css`.
- Dùng PascalCase cho component, type, interface, model Prisma và class TypeScript nếu cần thêm class. Dùng camelCase cho hàm, biến và field. Đặt tên hàm theo hành động như `getPosts`, `createComment`. Dùng `is`, `has` cho trạng thái boolean khi phù hợp và UPPER_SNAKE_CASE cho hằng số cấu hình như `MAX_IMAGE_BYTES`.
- Dùng alias `@/` cho import từ `src/` theo [tsconfig.json](tsconfig.json). Theo cách export của module cùng loại. Route trang thường export default, action và query dùng named export, Route Handler export theo phương thức HTTP. Dùng `import type` với import chỉ dùng làm kiểu.
- Giữ TypeScript strict. Khai báo kiểu rõ ở props và dữ liệu qua ranh giới client/server. Tận dụng kiểu suy ra từ Prisma và Zod khi phù hợp. Kiểu TypeScript không thay thế kiểm tra dữ liệu khi chạy.
- Dùng `async/await` cho I/O và `Promise.all` cho các thao tác độc lập như tải dữ liệu [profile](src/app/%5Blocale%5D/%28main%29/profile/%5Busername%5D/page.tsx). Kiểu dấu nháy, dấu chấm phẩy và thụt lề đang khác nhau giữa các file. Theo file đang sửa và giữ diff gọn.

### API, dữ liệu và đồng bộ

- Ưu tiên Server Component gọi query trong `server/` để đọc dữ liệu ban đầu như feed và profile. Các query hiện dùng `import "server-only"`. Dùng `"use server"` ở module Server Actions cho thao tác gọi từ UI. Trang thông báo tải dữ liệu qua action từ client theo luồng hiện có.
- Kiểm tra input, phiên đăng nhập và quyền trên server theo từng thao tác. Dùng schema Zod chung ở các luồng có schema, như [đăng nhập](src/features/auth/signin.schema.ts) và [auth actions](src/features/auth/actions.ts). Với HTTP, giữ đúng định dạng body, kết quả và status của endpoint. [Upload](src/app/api/upload/route.ts) nhận dữ liệu ảnh thô và trả `{ id, url }` với status 201, lỗi dự kiến trả `{ error }` cùng status tương ứng. [API tasks](src/app/api/tasks/route.ts) dùng dữ liệu trong bộ nhớ và chỉ là ví dụ.
- Giữ hợp đồng kết quả của action khi sửa, kể cả các trường lỗi mà UI đang đọc. Post dùng `success` và `error`, auth có dạng kết quả riêng. Xử lý lỗi dự kiến để caller hiển thị được, ghi lỗi kỹ thuật ở server và tránh trả chi tiết nội bộ cho UI.
- Dùng Prisma client chung. Dùng transaction khi các thay đổi phải thành công cùng nhau, như ghi bình luận và thông báo trong [comment actions](src/features/comment/actions.ts). Nếu thao tác chạm cả DB và file, xử lý trạng thái ghi dở theo mẫu dọn file khi lưu metadata thất bại ở upload.
- Sau khi ghi thành công, xác định trang và locale cần cập nhật trước khi dùng `revalidatePath`. Dùng `router.refresh()` khi cần lấy lại dữ liệu server theo luồng hiện có, ví dụ sau đăng nhập. Nếu UI cập nhật trước phản hồi server như lượt thích trong [PostCard](src/features/post/components/post-card.tsx), xử lý hoàn tác khi lỗi và đồng bộ khi dữ liệu mới về.

### UI và component

- Giữ Server Component cho phần đọc và render phía server. Dùng `"use client"` ở điểm cần hooks, sự kiện hoặc API trình duyệt. Truyền dữ liệu và callback qua props có kiểu rõ ràng. Giữ trạng thái form, hộp thoại và trạng thái gửi ở component. Dùng Context hiện có cho dữ liệu phiên dùng chung.
- Theo mẫu form hiện có với input quản lý bằng state, xử lý submit và kiểm tra lỗi trường khi phù hợp. Khóa thao tác khi đang gửi để giảm gửi lặp. Hiển thị lỗi bằng thông báo tại trường hoặc toast theo luồng hiện có. Xem [form đăng ký](src/features/auth/components/signup-page.tsx).
- Tái sử dụng `Button`, `Input`, `Dialog` và các thành phần Radix/shadcn trong `src/components/ui/`. Giữ label, điều hướng bàn phím và hành vi focus của thành phần. Dùng Tailwind và token giao diện trong [globals.css](src/app/globals.css), `cn` khi cần ghép class. Giữ CSS Module cho phần khung đang dùng nó. Kiểm tra bố cục trên màn hình nhỏ và lớn theo mẫu navbar và feed.
- Xử lý riêng trạng thái đang tải, lỗi và danh sách rỗng. Dùng `loading.tsx`, `error.tsx` hoặc `not-found.tsx` theo trạng thái route, và phản hồi tại component cho thao tác cục bộ. Theo next-intl ở luồng đã dịch và cập nhật cả [tiếng Việt](messages/vi.json) lẫn [tiếng Anh](messages/en.json) khi thêm key.

### Bảo trì và kiểm tra

- Mỗi hàm và component nên có một trách nhiệm rõ. Tách khi có phần độc lập hoặc logic lặp đáng kể, như phần hiển thị ảnh trong [PostImages](src/features/post/components/post-images.tsx). Giữ tác vụ có tác động như gửi form, gọi API hoặc ghi DB trong handler, effect hoặc code server phù hợp.
- Trước khi đổi query, schema, action hay UI chung, rà caller và kiểm tra ảnh hưởng tới các feature liên quan. Giữ tương thích với dữ liệu cũ, kiểu props, kết quả action, payload và đường dẫn media đã lưu. Kiểm tra quyền và bộ lọc dữ liệu khi luồng dùng chung thay đổi.
- Chạy kiểm tra nhỏ nhất phù hợp với thay đổi. Dùng script lint của repo cho mã, kiểm tra kiểu khi đổi hợp đồng kiểu, kiểm tra Prisma khi đổi schema và thử luồng bị ảnh hưởng khi cần. Nêu rõ phần chưa xác minh.

## Đề xuất cải thiện

- Khi có task liên quan đến một nhóm action, cân nhắc chuẩn hóa kết quả lỗi của nhóm đó sau khi rà caller. Mã hiện có nhiều dạng kết quả nên cần kế hoạch tương thích trước khi dùng một dạng chung.
- Khi sửa luồng ghi có nhiều màn hình phụ thuộc, rà phạm vi làm mới của từng route theo locale và kiểm tra dữ liệu hiển thị sau thao tác. Chốt phạm vi dựa trên caller thực tế trước khi thêm lớp cache.

## Hướng dẫn cho các task tiếp theo

1. AI phải đọc và tuân thủ `PROJECT_RULES.md` trước khi thực hiện task.
2. Đọc code liên quan, ưu tiên tái sử dụng cấu trúc, component, hàm và mẫu có sẵn.
3. Giữ kiến trúc và quy ước hiện tại. Chỉ thay đổi khi task yêu cầu hoặc đã thống nhất với người dùng.
4. Rà ảnh hưởng đến các feature khác và kiểm tra các luồng bị tác động trước khi hoàn thành.
5. Nếu một quy tắc không còn phù hợp, nêu lý do và đề xuất cập nhật tài liệu trước khi đổi cách triển khai.
