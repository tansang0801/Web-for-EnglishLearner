# Dùng Supabase cho đăng nhập và dữ liệu

Web cần đăng nhập, dữ liệu riêng cho từng người học và chi phí 0đ. Chúng ta dùng Supabase gói Free: có sẵn đăng nhập Google, dữ liệu dạng bảng SQL hợp với các liên kết người học, bộ từ, thẻ, tiến độ, và quyền truy cập được chặn ngay trong database nên không phải tự viết server.

## Các lựa chọn khác

- **Firebase:** cũng có sẵn đăng nhập, nhưng dữ liệu dạng tài liệu làm thống kê khó hơn và có giới hạn lượt đọc/ghi mỗi ngày.
- **Cloudflare D1:** dung lượng miễn phí lớn hơn (5 GB), nhưng phải tự viết API và đăng nhập, dễ sai về bảo mật.

## Hệ quả

- Dự án Free bị tạm dừng sau 1 tuần không hoạt động, phải tự khôi phục trong trang quản lý.
- Vượt 500 MB thì có thể bị chặn truy cập, nên có giới hạn số thẻ mỗi người và không lưu từng lượt ôn.
- Mọi lệnh gọi Supabase nằm trong một file, để muốn đổi dịch vụ thì chỉ viết lại phần đó.
