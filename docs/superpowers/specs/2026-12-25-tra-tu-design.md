# Thiết kế: Tra từ Anh–Việt và Việt–Anh

- Ngày: 2026-12-25. Hướng làm (cách 1) và việc tải ba file dữ liệu: **đã duyệt**.
- Ký hiệu: **[Bạn]** là điều bạn nói, **[Tôi]** là lựa chọn của tôi, sửa được.

## Mục đích

Người học tra được cả hai chiều ngay trong web, nghĩa đúng, nghe được phát âm, 0đ. **[Bạn]**

Không làm: thêm từ vừa tra vào bộ riêng, lịch sử tra, dịch cả câu.

## Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **1. File tĩnh đi cùng web (chọn)** | 0đ, không phụ thuộc dịch vụ ngoài | Web và repo nặng thêm |
| 2. Bảng trong Supabase | Tìm linh hoạt hơn | Chiếm chỗ trong 500 MB của tiến độ |
| 3. Gọi API ngoài | Ít code | API đã thử (dict.minhqnd.com) đang bị tạm dừng ngày 2026-12-25 |

## Nguồn dữ liệu [Tôi]

Đo ngày 2026-12-25 trên file thật:

| Nguồn | Mục từ | Dùng thế nào |
|---|---|---|
| Hồ Ngọc Đức Anh–Việt, bản 2008 (trong `VietAnh.zip` của OVDP) | 105.799 | Nghĩa chính chiều Anh → Việt |
| Hồ Ngọc Đức Việt–Anh, bản 2008 | 42.158 | Bổ sung chiều Việt → Anh |
| Wiktionary tiếng Anh, phần tiếng Việt (kaikki.org, bản trích 2026-10-30) | 45.519 | Nghĩa chính chiều Việt → Anh; đảo chiều để bù từ mới cho Anh → Việt |
| Hồ Ngọc Đức Anh–Việt, bản 2009 (`AnhViet.zip`) | 386.603 | **Không dùng**: phần "chuyên ngành" thêm vào có mục sai ("give up" chỉ có nghĩa "khai báo") |

Vì sao ghép: bộ Hồ Ngọc Đức cũ, "computer" chỉ có "máy điện toán", "máy tính" chỉ có "calculator". Wiktionary có đủ cả hai.

Mỗi phần nghĩa ghi rõ lấy từ nguồn nào. Giấy phép: bộ Hồ Ngọc Đức GPL, Wiktionary CC BY-SA 4.0. Web có trang "Nguồn từ điển", kèm bản GPL và link tới mã chuyển đổi.

## Người học thấy gì

- Mục **Tra từ** trên thanh điều hướng, cần đăng nhập như phần học. Đường dẫn `/lookup?from=en&q=achieve`, nút Quay lại dùng được.
- Gõ thì có gợi ý kèm nghĩa ngắn; dùng được phím mũi tên, Enter, Esc.
- Gõ không dấu ra danh sách từ có dấu để chọn ("dep": đẹp, dép, dẹp…). "hoà" và "hòa" là một.
- Gõ dạng biến đổi ra từ gốc ("went", "running", "cities"). Gõ sai chính tả thì gợi ý từ gần giống.
- Tra nhầm chiều thì tự lấy kết quả chiều kia và nói rõ.
- Mục từ: phiên âm, nút nghe Anh–Mỹ và Anh–Anh, từ tương ứng ở ngôn ngữ kia (bấm để tra tiếp), nghĩa theo loại từ, câu ví dụ, cụm từ. Mục dài thì thu gọn.

## Phát âm

- Tiếng Anh: bản ghi người thật `En-us-…`, `En-uk-…` trên Wikimedia Commons, hỏi lúc mở mục từ, có ghi công người đọc. Không có thì dùng giọng của trình duyệt đúng vùng.
- Tiếng Việt: giọng của trình duyệt; máy không có giọng Việt thì ẩn nút.
- Từ đang tra được gửi tới Wikimedia, nên trang Quyền riêng tư phải nói rõ.

## Cách chia code

- `scripts/build-dict.ts`: đọc dữ liệu gốc, ghi `public/dict/`. Chạy tay khi đổi dữ liệu.
- `src/dict.ts`: chuẩn hóa chữ, tải đúng mảnh cần, tìm và gợi ý. Không biết gì về giao diện.
- `src/screens/Lookup.tsx`: màn hình.

Mục từ xếp theo chữ đã bỏ dấu, cắt thành mảnh khoảng 60 KB. `index.json` giữ từ đầu của mỗi mảnh và sẵn gợi ý cho các đầu chữ trải trên nhiều mảnh, nên mỗi lần tra chỉ tải một, hai mảnh.

## Khi có lỗi

Không tải được mảnh: báo lỗi kèm nút Thử lại. Wikimedia lỗi: im lặng dùng giọng trình duyệt.

## Kế hoạch

1. Test rồi code phần đọc dữ liệu gốc và chuẩn hóa chữ.
2. Tạo dữ liệu thật; test trên dữ liệu thật với danh sách từ thông dụng.
3. Test rồi code tìm kiếm.
4. Giọng đọc theo vùng, màn hình, trang nguồn, quyền riêng tư.
5. Chạy hết test, build, xem trên trình duyệt ở cỡ điện thoại và máy tính, ghi nhật ký.
