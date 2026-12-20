# Socially UI

The prototype describes a shared application shell, a feed and a profile. This implementation uses the existing Socially branding and real application routes. The feed and profile share post cards, actions and the image dialog.

| Location | Responsibility |
| --- | --- |
| src/app/[locale]/(main) | Routes, server composition and loading/error boundaries |
| src/components/layout | Header, sidebar and responsive shell |
| src/components/ui | Shared controls, cards, tabs, dialogs and skeletons |
| src/features/post and src/features/user | Feature components, server queries and actions |

The shell CSS module defines layout sizing and spacing. It uses the existing theme variables in globals.css and the theme provider for dark mode. The server pages load data through feature queries. Transient dialog and form state stays within the responsible component, and mutations go through server actions. An empty feed has its own message; server actions and forms report failures where the user can recover.

Run Docker Desktop, execute `bash docker-start-wsl.sh` and enter `boot`. Open http://localhost:3000. The feed and profile share the post dialog and image viewer.

To add a feature, add a route under the matching locale group and compose feature components there. Place database reads in a server query and mutations in an authenticated server action. Reuse the shared buttons, cards and dialogs before introducing a new primitive. Apply access rules in the query or action so a new screen inherits the same rules.

## Kiểm tra giao diện và bài viết

### Route thật và PostgreSQL local

- Bảng tin chạy tại `/en` và `/vi`. Hộp tìm bài áp dụng bộ lọc quyền xem của bảng tin. Hồ sơ chạy tại `/<locale>/profile/<username>`. Trang đăng nhập và đăng ký dùng chung `/<locale>/auth`.
- Bảng tin và hồ sơ dùng chung thẻ bài, phần bình luận và trình xem ảnh. Phản hồi hỗ trợ một cấp. Server kiểm tra quyền bình luận, trạng thái bình luận gốc và bài viết chứa bình luận đó trước khi ghi. Gợi ý và danh sách bạn bè lấy dữ liệu PostgreSQL theo quyền hiện có.
- Kiểm tra trong Edge ở 1440 × 900 và 390 × 844 với dữ liệu trong PostgreSQL local. Đã thử quyền xem bài, tìm kiếm, tải thêm bình luận, gửi phản hồi, viết bình luận từ trình xem ảnh, zoom, chuyển ảnh, theo dõi, chỉnh sửa hồ sơ, tải lên hai ảnh và đổi sáng/tối. Đã tải lại trang và đối chiếu các thao tác ghi với DB.
- Stories và Sự kiện cần chốt dữ liệu, quyền xem và thời hạn trước khi triển khai. Google OAuth bằng tài khoản thật và thao tác trên điện thoại thật vẫn cần kiểm tra.

### Các lần đối chiếu trước

- Đối chiếu prototype bảng tin và hồ sơ trong Edge ở 1440 × 900 và 390 × 844. Header cao 73 px tính cả viền, sidebar 248 px trên desktop và ẩn trên mobile. Thẻ bài trên bảng tin rộng 809 px ở desktop và 343 px ở mobile trong lần đo.
- Phát hiện thanh đầu trang tràn ở chiều rộng 320 px khi đã đăng nhập. Thu gọn nút ở màn hình nhỏ, căn giữa phần đầu hồ sơ trên mobile và giữ locale khi bấm logo hoặc mở hồ sơ từ thẻ bài.
- Dùng tài khoản và dữ liệu kiểm thử trong PostgreSQL local. Các route đã mở gồm `/en`, `/vi`, `/en/profile/<username>`, `/vi/profile/<username>`, `/en/signin` và `/vi/signin`. Đăng nhập bằng email và mật khẩu, gửi bình luận từ bảng tin, kiểm tra bộ đếm, đóng và mở lại dialog, tải hồ sơ để xác nhận dữ liệu đã lưu và đổi ngôn ngữ ngay trên hồ sơ.
- Thử mở ảnh thứ hai, chuyển ảnh bằng phím mũi tên và nút, phóng to rồi đổi ảnh để xác nhận zoom về 100%. Dùng Escape để đóng dialog lồng nhau và xác nhận focus quay lại nút đã mở.
- Bản sửa đã được kiểm tra lại ở 320 × 844 khi đăng nhập. Header và hồ sơ hết tràn ngang. Mô phỏng chạm ở 390 × 844 để mở ảnh, zoom và chuyển ảnh. Bài một ảnh chỉ có nút zoom, bài không có ảnh không hiện nút mở ảnh.
- Ngắt mạng khi gửi bình luận từ hồ sơ để xác nhận lỗi và nội dung đã nhập vẫn còn. Bật mạng, gửi lại thành công và tải bảng tin để xác nhận bình luận thứ hai cùng bộ đếm.
- Build production bằng Docker thành công, gồm kiểm tra kiểu và lint. ESLint chạy độc lập trên `src` báo 0 lỗi và 6 cảnh báo. Các lệnh kiểm tra cục bộ của Next.js gặp tệp tạo cũ và lỗi quyền trong `.next`.

Trước khi bàn giao bản triển khai, cần thử Google OAuth bằng tài khoản thật và thao tác trên điện thoại thật.
