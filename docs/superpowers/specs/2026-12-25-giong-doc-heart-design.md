# Giọng Heart cho câu và bài đọc (2026-12-25)

## Vì sao
Chủ dự án thấy giọng đọc của trình duyệt khó nghe và muốn giọng "đẳng cấp". Nghe thử ngày 2026-12-25, chọn Kokoro `af_heart`. **[Bạn]**

## Làm gì
- Tạo sẵn **bản đọc sẵn** (MP3, giọng `af_heart`) cho mọi câu web đọc ở bộ mẫu (`câu luyện`, không có thì câu ví dụ) và mọi bài đọc (bộ mẫu và chủ đề).
- Từng từ vẫn dùng **phát âm mẫu** (người thật). Bộ riêng vẫn dùng giọng trình duyệt (bản chọn giọng cùng ngày).
- Bản đọc sẵn phát được cả khi máy không có giọng tiếng Anh. Tải lỗi thì lùi về giọng trình duyệt như cũ.

## Không làm
Không thêm nút đọc mới, không đổi database, không tạo giọng cho thẻ của người học, không nút chỉnh tốc độ.

## Đã cân nhắc
1. Chọn giọng trình duyệt hay hơn: ít code, nhưng mỗi máy một giọng. Giữ cho bộ riêng.
2. **Tạo sẵn file bằng Kokoro (đã chọn):** máy nào cũng một giọng, miễn phí; đổi lại thêm khoảng vài chục MB file và một lệnh tạo chạy trên máy chủ dự án.
3. Chạy Kokoro trong trình duyệt người học: phải tải mô hình hàng trăm MB (bản 8 bit 92 MB), quá nặng cho điện thoại.

## Quyết định
- Tên file đi theo **chữ được đọc** (`public/narration/<mã băm FNV-1a 64 bit>.mp3`), nên câu đã sửa không bao giờ phát nhầm bản cũ, và không cần thêm cột database.
- Âm thanh giống bản đã nghe thử: cắt lặng hai đầu, `loudnorm I=-18 TP=-1.5`, MP3 24 kHz mono 64 kb/s, nghỉ 0,25 giây giữa các câu của bài.
- `kokoro-js` 1.2.1 là devDependency (Apache 2.0); web không tải nó. Lệnh tạo cần `ffmpeg`.
- Trang "Nguồn âm thanh" nói rõ câu và bài đọc do giọng AI đọc.

## Kiểm
Test: câu bộ mẫu phát file, bộ riêng dùng giọng trình duyệt, bài đọc nghe được khi máy không có giọng; mọi câu và bài đều có file, không file thừa. Rà phiên âm máy của các từ có hai cách đọc.
