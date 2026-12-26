# Refactor ranh giới module Socially

Phạm vi dựa trên [báo cáo cấu trúc](../reports/brainstorm-261226-1025-socially-structure.md). Giữ Next.js, npm, hai tiến trình, API, Prisma và cách triển khai hiện tại.

| Đợt | Thay đổi | Kiểm tra |
| --- | --- | --- |
| 01 | Đặt transaction comment và reaction trong `server/` của từng tính năng. Actions giữ xác thực, kiểm tra đầu vào và cập nhật cache. | Đối chiếu transaction, chạy test quyền xem bài và kiểm tra kiểu |
| 02 | Chuyển đọc, ghi và xóa ảnh upload vào `features/media/server/`. Route giữ kiểm tra request, trả phản hồi và điều phối. | Test đọc lại, thiếu file, tạo file trùng và xóa ảnh |
| 03 | Đồng bộ tài liệu cấu trúc với mã và Docker hiện tại. | Đối chiếu đường dẫn, lệnh và target với repo |

Điều kiện hoàn tất là giữ thứ tự kiểm tra quyền, ghi dữ liệu, tạo thông báo và cập nhật cache, cùng đường dẫn ảnh, mã HTTP và phản hồi cũ. Hoàn tác theo từng nhóm file. Thay đổi cấu trúc này không yêu cầu chuyển dữ liệu.

## Kết quả

- Đã hoàn thành cả ba đợt. Bảy test đơn vị, TypeScript, ESLint trên `src` và `git diff --check` đều đạt.
- Kiểm tra quyền xem bài và lưu trữ ảnh bằng test đơn vị. Chưa chạy test tích hợp với PostgreSQL, Redis hoặc trình duyệt.
