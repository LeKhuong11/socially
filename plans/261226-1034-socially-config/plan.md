---
title: Cấu hình và kiểm thử nền cho Socially
status: completed
created: 2026-12-26
---

# Cấu hình và kiểm thử nền cho Socially

Phạm vi dựa trên [báo cáo cấu trúc](../reports/brainstorm-261226-1025-socially-structure.md). Giữ hành vi, API, npm, Next.js và cấu hình Docker hiện tại.

| Đợt | Công việc | Trạng thái |
| --- | --- | --- |
| 01 | [Tài liệu và mẫu env](phase-01-docs.md) | Hoàn tất |
| 02 | [Kiểm thử quyền xem bài](phase-02-tests.md) | Hoàn tất |

## Tiêu chí

- README mô tả đúng cách chạy web, realtime và schema. Mẫu env ghi rõ giá trị mặc định và phần Compose cấp.
- Lệnh test kiểm tra quyền xem bài cho khách, chủ bài và các nhóm bạn bè mà không cần database hoặc Redis.
- Các file chạy production và mã nguồn hiện tại giữ nguyên.

## Hoàn tác

Hoàn tác README, mẫu env, các file test và thay đổi trong manifest npm theo từng đợt. Không có thay đổi dữ liệu.

## Kết quả kiểm tra

- Ba test Vitest, ESLint CLI trên `src`, TypeScript và kiểm tra cấu hình Compose đều đạt.
- Next.js biên dịch thành công. Bước cuối của build gặp lỗi quyền ghi cache ESLint và TypeScript trong `.next/cache`. Chưa khởi động các dịch vụ để thử luồng realtime.
