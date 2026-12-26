# Bàn giao Socially

## Hiện trạng

- Ứng dụng dùng Next.js 15, React 19, Prisma 6 và PostgreSQL. Schema đang chạy nằm trong [prisma/schema](../prisma/schema).
- Bảng tin và hồ sơ đã có bố cục responsive, dùng chung thẻ bài viết và dialog xem ảnh. Cấu trúc UI và luồng dữ liệu đã được ghi trong [implementation.md](design/implementation.md).
- Google OAuth qua NextAuth đã thay Firebase. Điền thông tin OAuth phía server theo README để thử với tài khoản thật. Ảnh tải lên lưu tại `public/uploads/`, được Docker gắn từ project và Git bỏ qua.
- Bản Docker production đã build thành công và app báo Healthy. Đã đối chiếu prototype trong Edge và kiểm tra bình luận, xem ảnh bằng dữ liệu PostgreSQL local. Xem kết quả tại [implementation.md](design/implementation.md).
- Luồng kết bạn ghi PostgreSQL rồi phát tín hiệu tới hai tài khoản. Trang chủ, trang quản lý lời mời và hồ sơ làm mới dữ liệu khi có thay đổi.
- Next.js và Socket.IO chạy ở hai service Docker. Kết nối qua `/api/realtime`, xác thực bằng cookie phiên và vào kênh `user:{userId}`. Redis chuyển sự kiện từ emitter phía Next.js tới Socket.IO. Đã thử phát sự kiện tới hai kết nối của cùng một tài khoản và xác nhận tài khoản khác không nhận được.
- [Cấu hình Next.js](../src/server/config.ts) gom biến môi trường phía server. [Tiến trình Socket.IO](../src/entrypoints/realtime.mjs) đọc env riêng.

## Việc cần làm theo thứ tự

### 1. Đối chiếu giao diện

- [x] Đọc [PROJECT_RULES.md](../PROJECT_RULES.md), mở [prototype](design/index.html) và chạy app local.
- [x] So sánh header, sidebar, độ rộng bảng tin, thẻ bài và phần đầu hồ sơ ở kích thước desktop và mobile. Kiểm tra cuộn ngang, vùng bấm và điều hướng locale.
- [x] Sửa các điểm phát hiện khi đối chiếu và kiểm tra giao diện với dữ liệu trong PostgreSQL local.
- [ ] Kiểm tra trực tiếp các trạng thái đang tải và lỗi của route bảng tin và hồ sơ.

### 2. Dialog bài viết và bình luận

- [x] Tạo component trong `src/features/post/components/` và dùng chung từ bảng tin lẫn hồ sơ. Mở đúng bài, có tiêu đề dialog, đóng bằng Escape và trả focus về nút đã mở.
- [x] Dùng lại truy vấn, kiểm tra quyền xem và action bình luận. Đặt quy tắc truy cập và ghi dữ liệu ở server.
- [x] Hiển thị trạng thái chưa có bình luận, đang gửi và lỗi. Khi gửi thành công, kiểm tra danh sách và bộ đếm cập nhật đúng ở cả hai màn hình.

### 3. Trình xem nhiều ảnh

- [x] Mở đúng ảnh được chọn, thêm nút trước và sau, hỗ trợ phím mũi tên và Escape.
- [x] Thêm zoom và đặt lại zoom khi đổi ảnh hoặc đóng trình xem. Đã thử thao tác chạm trong Edge.
- [ ] Kiểm tra trình xem trên điện thoại thật.
- [x] Giữ URL media đã lưu. Kiểm tra bài một ảnh, nhiều ảnh và bài không có ảnh.

### 4. Xác minh và ghi lại kết quả

- [x] Chạy kiểm tra kiểu, lint và build production bằng Docker.
- [x] Dùng tài khoản local kiểm tra bài có nhiều ảnh từ bảng tin và hồ sơ. Gửi bình luận, đóng và mở lại dialog, sau đó tải lại trang để xác nhận dữ liệu đã lưu.
- [x] Kiểm tra đăng nhập và chuyển ngôn ngữ sau đổi UI. Ghi các route, kích thước màn hình và ca đã kiểm tra trong [implementation.md](design/implementation.md).
- [x] Ghi rõ các bước còn cần kiểm thử thủ công trước khi bàn giao.

Stories thuộc đợt sau. Cần chốt dữ liệu, thời hạn hiển thị và quyền xem trước khi triển khai.

## Kế hoạch realtime, thông báo và nhắn tin

**Trạng thái:** Đã triển khai. PostgreSQL lưu trạng thái chính. Socket.IO phát tín hiệu sau khi DB ghi thành công. Client tải lại khi kết nối lại để bù sự kiện bị lỡ.

| Đợt | Kết quả | Phụ thuộc |
| --- | --- | --- |
| 1 | Đồng bộ lời mời kết bạn giữa hai tài khoản | Socket.IO và Redis hiện có |
| 2 | Popup ở chuông, số chưa đọc và trang thông báo đầy đủ | Đợt 1 |
| 3 | Hội thoại 1–1, tin văn bản, emoji và sticker | Kết nối realtime từ đợt 1 |
| 4 | Popup chat và màn hình chat riêng dùng chung dữ liệu | Đợt 3 |
| 5 | Mở rộng chat nhóm, reaction và theme hội thoại | Đợt 4 |

### Đợt 1 · Lời mời kết bạn realtime

- [x] **1.1 · Phát sự kiện sau khi lưu** (`standard`, batch 1). Đọc [actions kết bạn](../src/features/friends/actions.ts), [emitter](../src/server/realtime.ts) và [Socket.IO server](../src/entrypoints/realtime.mjs). Sửa `src/features/friends/actions.ts`, `src/server/realtime.ts` để báo thay đổi tới cả hai tài khoản khi gửi, hủy, từ chối, chấp nhận hoặc hủy kết bạn. Redis lỗi thì ghi log, thao tác đã lưu vẫn báo thành công.
- [x] **1.2 · Làm mới màn hình và xử lý kết nối lại** (`standard`, batch 2). Sửa `src/components/providers/auth-provider.tsx` và tạo `src/lib/realtime-events.ts` để dùng một kết nối theo phiên cùng tên sự kiện có kiểu dữ liệu chung. Làm mới dữ liệu ở trang chủ, `/friends` và hồ sơ khi liên quan. Gỡ listener khi đóng phiên.
- **Kiểm tra** — A và B thao tác qua hai trình duyệt. Trạng thái cập nhật ở cả hai phía, tài khoản C không nhận sự kiện. Tắt mạng trên B khi A gửi lời mời, bật lại và kiểm tra lời mời xuất hiện.

### Đợt 2 · Popup thông báo ở chuông

- [x] **2.1 · Truy vấn và đồng bộ số chưa đọc** (`standard`, batch 3). Đọc `src/features/notification/server/queries.ts`, `src/features/notification/actions.ts`. Sửa hai file này để lấy tối đa **5 thông báo mới nhất** theo thời gian và đếm toàn bộ thông báo chưa đọc theo người nhận hiện tại. Phát tín hiệu sau khi ghi và sau khi đánh dấu đã đọc. Nối các nơi tạo thông báo ở `src/features/friends/actions.ts`, `src/features/follow/actions.ts`, `src/features/comment/server/insert-comment.ts` và `src/features/reaction/server/save-post-reaction.ts`.
- [x] **2.2 · Mở popup từ chuông** (`standard`, batch 4). Tạo `src/features/notification/components/notification-popover.tsx` và `notification-list.tsx` trong cùng thư mục. Sửa `src/components/layout/desktop-navbar.tsx`, `src/components/layout/mobile-navbar.tsx`, `src/features/notification/components/notifications-page.tsx` và `messages/{en,vi}.json`. Chuông mở panel nhỏ canh phải, có badge chưa đọc, trạng thái trống/đang tải/lỗi và **Xem tất cả** dẫn tới `/[locale]/notifications`. Mở panel giữ nguyên trạng thái chưa đọc. Bấm một mục đánh dấu mục đó rồi đi tới nội dung liên quan nếu có đích hợp lệ. Panel hỗ trợ Escape, focus và màn hình hẹp.
- **Kiểm tra** — Tạo 6 thông báo có thời gian khác nhau. Popup hiện đúng 5 mục mới nhất, badge đếm đủ thông báo chưa đọc. Bấm một mục ở tab A thì tab B cập nhật. **Xem tất cả** mở đúng route theo ngôn ngữ. Thử trạng thái rỗng, đóng bằng bàn phím và kiểm tra panel không tràn màn hình ở 390 px.

### Đợt 3 · Dữ liệu và gửi tin nhắn 1–1

- [x] **3.1 · Hội thoại, quyền và lịch sử** (`standard`, batch 5). Đọc [schema nhắn tin](../prisma/schema/messaging.prisma) và [quyền người dùng](../prisma/schema/user.prisma). Tạo `src/features/chat/server/conversations.ts` và `src/features/chat/server/queries.ts`. Chỉ luồng mở chat trực tiếp mới dùng `directKey` chuẩn hóa cặp người dùng. Các thao tác đọc, gửi và đánh dấu đã đọc nhận `conversationId` và kiểm tra thành viên còn hoạt động trên server. Bản đầu cho bạn bè nhắn tin theo quyền nhận tin và trạng thái chặn. Lịch sử dùng con trỏ ổn định theo `createdAt` và `id`.
- [x] **3.2 · Gửi văn bản, emoji và sticker** (`standard`, batch 6). Đọc [schema sticker](../prisma/schema/media.prisma). Sửa `prisma/schema/messaging.prisma`, tạo `src/features/chat/actions.ts` và `src/features/chat/server/messages.ts`. Emoji Unicode đi trong nội dung `TEXT`. Sticker gửi dưới dạng `STICKER` với `stickerId`; server kiểm tra sticker thuộc bộ được phép dùng. Dùng mã gửi giữ nguyên khi thử lại, với ràng buộc duy nhất theo hội thoại và người gửi, tương thích với tin cũ. Ghi tin, cập nhật tin cuối và số chưa đọc trong cùng giao dịch.
- [x] **3.3 · Đã đọc và sự kiện tin nhắn** (`standard`, batch 7). Sửa `src/features/chat/actions.ts`, `src/lib/realtime-events.ts` và `src/server/realtime.ts`. Mốc đọc chỉ tiến lên và cập nhật số chưa đọc trong cùng giao dịch. Phát tín hiệu tới kênh riêng của các thành viên sau khi ghi. Người vừa mở popup, chuyển trang hoặc kết nối lại lấy dữ liệu thiếu từ DB.
- **Kiểm tra** — A và B gửi văn bản có dấu, emoji và sticker. Thử cùng mã gửi hai lần chỉ tạo một tin, sticker không hợp lệ bị từ chối, C không đọc hoặc gửi được. Thử hai yêu cầu mở chat cùng lúc chỉ có một hội thoại. Kiểm tra phân trang, thao tác đã đọc đồng thời và gửi sau khi một bên bị chặn.

### Đợt 4 · Popup chat và màn hình chat riêng

- [x] **4.1 · Tạo giao diện dùng chung** (`standard`, batch 8). Tạo `src/features/chat/components/conversation-panel.tsx`, `message-list.tsx`, `message-composer.tsx`, `emoji-picker.tsx` và `sticker-picker.tsx` trong cùng thư mục. Dùng một nguồn dữ liệu client theo `conversationId` cho danh sách tin, bản nháp, tin đang gửi và thử lại. Bên tải dữ liệu giữ danh sách hợp nhất theo ID khi có tín hiệu realtime hoặc tải thêm lịch sử.
- [x] **4.2 · Gắn hai cách mở chat** (`standard`, batch 9). Tạo `src/features/chat/components/chat-popup.tsx`, `src/features/chat/components/messages-page.tsx`, `src/app/[locale]/(main)/messages/page.tsx` và `src/app/[locale]/(main)/messages/[conversationId]/page.tsx`. Sửa `src/app/[locale]/(main)/layout.tsx`, navbar và `src/features/user/components/profile-page.tsx` để mở popup một hội thoại ở góc dưới desktop. Popup có **Mở toàn màn hình** dẫn tới URL hội thoại. Mobile mở màn hình chat riêng. Khi vào route của hội thoại đang mở, thu popup và giữ bản nháp. Dùng chung danh sách tin và ô nhập ở cả hai nơi.
- **Kiểm tra** — Mở popup từ hồ sơ, soạn bản nháp, mở toàn màn hình và tiếp tục gửi. Tin đến chỉ xuất hiện một lần, số chưa đọc cập nhật đúng. Thử đóng/mở, nhập emoji và sticker, lỗi gửi, tải thêm lịch sử, truy cập trực tiếp URL hợp lệ và URL của hội thoại không có quyền.

### Đợt 5 · Chat nhóm, reaction và theme

- **Chat nhóm.** `GROUP` dùng cùng danh sách tin và ô nhập. Chủ nhóm cấp hoặc thu quyền quản trị. Chủ nhóm và quản trị viên có thể quản lý thành viên theo quyền. Thành viên chỉ xem lịch sử từ lần tham gia gần nhất. Sau khi rời hoặc bị xóa, tài khoản mất quyền đọc, gửi và nhận tín hiệu mới của nhóm. Socket.IO tiếp tục dùng kênh riêng theo tài khoản.
- **Reaction tin nhắn.** Dùng model `MessageReaction` hiện có. Bổ sung action gắn/bỏ reaction và cập nhật theo ID tin nhắn. Renderer vẫn có thể hiển thị reaction cho cả văn bản lẫn sticker.
- **Theme hội thoại.** Dùng `Conversation.themeColor` làm thiết lập chung. Chọn từ danh sách token màu có sẵn và kiểm tra quyền sửa ở server. Popup và màn hình riêng đọc cùng token. Nếu sau này cần theme cá nhân, lưu ở mức thành viên. Đổi thiết lập sẽ phát sự kiện riêng cho hội thoại.
- **Tiêu chí cho đợt mở rộng** — Thêm nhóm mà không nhân đôi UI đọc/gửi tin. Người bị xóa khỏi nhóm mất quyền nhận sự kiện. Reaction và theme cập nhật đồng nhất ở popup và màn hình chat.

### Kiểm tra và điểm dừng

- Sau mỗi đợt chạy `npm test`, ESLint cho file đã sửa và `git diff --check`. Khi đổi schema, chạy `npx prisma validate --schema prisma/schema` và kiểm tra dữ liệu cũ trên DB local trước khi áp dụng.
- Trước khi bàn giao, build bằng `docker compose --env-file .env -f docker/docker-compose.yml build app realtime` và ghi kết quả các ca hai trình duyệt ở đợt tương ứng.
- Khi Redis gián đoạn, giữ luồng đọc từ PostgreSQL và tải lại sau khi kết nối. Nếu popup chat cần tạm ẩn, giữ đường vào `/messages` làm phương án dự phòng.
- Bản cập nhật có SQL thêm cột mã gửi và chỉ mục duy nhất. SQL chạy lại được và giữ mã gửi của tin nhắn cũ ở `NULL`. Service schema cũng nạp ba nhãn dán mặc định. Các lệnh chạy trực tiếp nằm trong README.

### Kết quả nghiệm thu realtime

- Docker build thành công cho web, realtime và schema. App, PostgreSQL, Redis và Socket.IO đều báo healthy trong dự án kiểm thử cô lập. SQL nâng cấp chạy hai lần và giữ nguyên cả hai bản ghi tin cũ dùng để kiểm tra.
- 24 test đạt khi bật PostgreSQL thử nghiệm. Đã kiểm tra mở chat đồng thời, gửi trùng mã, sticker hợp lệ và không hợp lệ, phân trang, mốc đọc chỉ tiến lên, chặn tài khoản, và quyền nhóm sau khi rời hoặc tham gia lại. Prisma validate, TypeScript và ESLint đều đạt.
- Trên Edge, hai phiên nhận cập nhật lời mời và phiên ngoài cuộc không nhận sự kiện. Lời mời lưu khi Socket.IO dừng xuất hiện sau khi kết nối lại. Khi Redis khởi động lại, socket đang mở nhận tín hiệu đọc lại dữ liệu.
- Đã kiểm tra chuông 5 mục mới nhất với tổng số chưa đọc lớn hơn 5, đồng bộ đánh dấu đã đọc giữa hai tab, đường dẫn theo locale và đóng bằng Escape ở 390 px.
- Đã kiểm tra giữ bản nháp khi mở chat toàn màn hình, tin văn bản có emoji, nhãn dán, URL ngoài quyền, chat nhóm, reaction và mất quyền ngay trên màn hình đang mở. Màu hội thoại được kiểm tra cả ở UI lẫn PostgreSQL.

## Chạy local

Từ thư mục gốc project, mở Docker Desktop rồi chạy:

```bash
bash docker-start-wsl.sh
boot
```

Mở http://localhost:3000. Dùng DB local và tài khoản kiểm thử với ít nhất một bài có nhiều ảnh.
