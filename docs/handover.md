# Bàn giao Socially

## Hiện trạng

- Ứng dụng dùng Next.js 15, React 19, Prisma 6 và PostgreSQL. Schema đang chạy nằm trong `prisma/schema/`. Bản thiết kế dữ liệu nằm ở [schema.prisma](schema.prisma).
- Bảng tin và hồ sơ đã có bố cục responsive, dùng chung thẻ bài viết và dialog xem ảnh. Cấu trúc UI và luồng dữ liệu đã được ghi trong [implementation.md](design/implementation.md).
- Google OAuth qua NextAuth đã thay Firebase. Điền thông tin OAuth phía server theo README để thử với tài khoản thật. Ảnh tải lên lưu tại `public/uploads/`, được Docker gắn từ project và Git bỏ qua.
- Bản Docker production đã build thành công và app báo Healthy. Đã đối chiếu prototype trong Edge và kiểm tra bình luận, xem ảnh bằng dữ liệu PostgreSQL local. Xem kết quả tại [implementation.md](design/implementation.md).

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

## Chạy local

Từ thư mục gốc project, mở Docker Desktop rồi chạy:

```bash
bash docker-start-wsl.sh
boot
```

Mở http://localhost:3000. Dùng DB local và tài khoản kiểm thử với ít nhất một bài có nhiều ảnh.
