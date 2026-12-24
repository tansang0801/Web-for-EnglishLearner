# Thiết kế: Giao diện Vườn cây

- Ngày: 2026-12-24
- Trạng thái: **đã duyệt** (2026-12-24), người dùng thêm yêu cầu tự chỉnh giờ đổi cảnh
- Mẫu: [preview/giao-dien-dong-co.html](../../../preview/giao-dien-dong-co.html), mẫu **B · Vườn cây**.
- Thay phần phong cách của [bản giao diện mới](2026-12-24-giao-dien-moi-design.md). Phần hành vi ở đó giữ nguyên.

## Mục đích

Web có hình ảnh riêng: đồng cỏ và bầu trời theo ảnh tham khảo người dùng gửi, đổi theo giờ thật. Cây của người học đứng giữa đồng, nên cảnh gắn với tiến độ học chứ không chỉ để trang trí.

**Giữ nguyên:** lịch ôn, database, đăng nhập, mọi chức năng đang có, chi phí 0đ, không thêm thư viện.

**Không làm:** đổi nội dung hay luồng học, thêm âm thanh, thời tiết thật, lấy vị trí để tính giờ mặt trời.

## Màu

| Dùng cho | Sáng | Hoàng hôn | Đêm |
|---|---|---|---|
| Trời (trên → chân trời) | `#95ACB0` → `#D6D3C0` | `#9398B3` → `#E3A189` → `#F7CF8E` | `#0B1718` → `#28403A` |
| Cỏ | `#456420` | `#4D4A17` | `#15240A` |
| Chữ chính / nền kem | `#1B2410` / `#F3F1E2` | như sáng | `#EEEBD9` / `#0D1508` |

Chữ nhỏ phải đạt tương phản 4,5:1: đặt trên trời, trên khung kem hoặc trên phần cỏ đậm, không đặt trên dải cỏ sáng sát chân trời. Bốn mức nhớ và năm mức độ thuộc giữ màu riêng như hiện nay.

## Giờ

| Buổi | Giờ trên máy |
|---|---|
| Sáng | 05:00 – 16:00 |
| Hoàng hôn | 16:00 – 18:30 |
| Đêm | 18:30 – 05:00 |

Đang mở web mà qua mốc thì cảnh tự đổi.

Giờ trong bảng là mặc định, người học **tự chỉnh được**.

## Cài đặt (trang Tài khoản, lưu trên từng thiết bị)

- **Nền:** Theo giờ (mặc định, thay "Theo máy"), Sáng, Hoàng hôn, Tối. Ba lựa chọn sau giữ nguyên một cảnh. Hoàng hôn dùng khung nền sáng.
- **Giờ đổi cảnh** (khi chọn Theo giờ): ba ô giờ bắt đầu của sáng, hoàng hôn, đêm, và nút về giờ mặc định. Giờ phải tăng dần; sai thì báo lỗi và không lưu. Dữ liệu lưu bị hỏng thì dùng giờ mặc định.
- **Gió, mây và chim:** Bật hoặc Tắt.

## Màn hình

- **Giới thiệu:** tiêu đề và nút đăng nhập trên trời; sáu giai đoạn cây mọc thành hàng trên đồng. Bên dưới giữ thẻ lật thử, lịch ôn mẫu và khối mời bắt đầu, đặt trên nền kem. Mục "6 mốc của cây" cũ bỏ đi vì hàng cây đã nói điều đó.
- **Trang chính:** số thẻ hôm nay trên trời, hai nút học trên đồng, cây đứng bên phải. Chuỗi ngày, độ thuộc và thẻ 7 ngày tới là khung kem nổi trên cỏ. Cỏ phủ màn hình đầu rồi chuyển dần sang màu đậm phẳng. Đường chân trời nằm ngay dưới tiêu đề, dù tiêu đề dài hay ngắn.
- **Học thẻ và gõ từ:** thẻ kem viền gỗ đứng giữa đồng. Cỏ lay, không có mây và chim.
- **Học xong:** cây đứng trên đồng, hoa giấy như cũ.
- **Các màn còn lại** (bộ từ, chi tiết bộ, luyện thêm, tài khoản, quyền riêng tư, nguồn âm thanh): nền kem hoặc xanh đen theo buổi, cùng bộ màu, không chuyển động. Bìa bộ từ đổi sang năm màu cùng tông.
- **Điện thoại:** giữ thanh điều hướng dưới màn hình; hàng cây xếp 3 cột.

## Chuyển động

- Cỏ lay theo gió, mây trôi, thỉnh thoảng một đàn chim bay qua (10–22 giây một đàn). Đêm có trăng và sao.
- Máy bật giảm chuyển động thì tắt sẵn. Tab ẩn thì không vẽ.
- Tắt được ở trang Tài khoản, cho ai thấy rối hoặc máy yếu.

## Phương án

| Phương án | Đánh đổi |
|---|---|
| **1. Vẽ cỏ, trời, chim bằng canvas và CSS (chọn)** | Không tải ảnh, đổi màu theo giờ dễ; phải tự giữ cho nhẹ máy |
| 2. Ảnh hoặc video đồng cỏ thật | Đẹp như ảnh chụp; nặng, phải lo bản quyền, mỗi buổi một bộ file |
| 3. Chỉ CSS và SVG | Nhẹ hơn; cỏ trông phẳng |

## Cách làm

- `src/theme.ts`: hàm tính buổi từ giờ (có test ở các mốc), đặt `data-theme` như hiện nay và thêm `data-sky`. Đoạn script trong `index.html` sửa theo để trang không chớp.
- Phần vẽ đồng cỏ tách một file, thay `Scene.tsx`. Không có canvas (như khi chạy test) thì bỏ qua, chỉ còn màu nền.
- Viết lại màu và khung trong `src/styles.css`; `Plant.tsx` đổi màu cho hợp đồng cỏ, bỏ chậu khi đứng trên cỏ.
- **Font:** Inter Tight (miễn phí), đặt cùng web như font hiện nay, không gọi Google lúc chạy. Cần tải file font về; mình sẽ hỏi trước khi tải.

## Kiểm tra

- Test: mốc giờ, lựa chọn nền và hiệu ứng được nhớ, test cũ vẫn qua (sửa test "chọn nền" theo tên mới).
- Xem bằng trình duyệt: ba buổi, máy tính và khung 375px.
- Chưa kiểm được từ đây: độ mượt và pin trên điện thoại thật.
