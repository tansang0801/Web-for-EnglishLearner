# Thiết kế: Web học từ vựng (bản đầu)

- Ngày: 2026-12-23
- Trạng thái: **đã duyệt** (2026-12-23)
- Thuật ngữ: xem [GLOSSARY.md](../../../GLOSSARY.md)

Ký hiệu nguồn của mỗi quyết định: **[Bạn]** là điều bạn đã nói, **[Đề xuất]** là lựa chọn của tôi và bạn có thể sửa.

## 1. Mục đích

Một web nhỏ để nhiều người học từ vựng. Người mới có sẵn bộ mẫu để học ngay, và ai cũng tự tạo được bộ riêng.

**Mục tiêu**
- Nhiều người dùng, mỗi người có tiến độ riêng. **[Bạn]**
- Có cả bộ mẫu do bạn soạn lẫn bộ riêng do người học tạo. **[Bạn]**
- Hosting, cloud, server và tên miền đều miễn phí. **[Bạn]**
- Quy mô nhỏ. **[Bạn]**
- Học bằng lật thẻ và gõ từ. **[Bạn]**
- Bộ mẫu có sẵn phát âm mẫu. **[Bạn]**
- Sau này đổi dịch vụ được. **[Bạn hỏi, tôi đưa thành yêu cầu]**
- Dùng tốt trên điện thoại và máy tính, tiến độ tự đồng bộ. **[Đề xuất]**

**Không làm ở bản đầu [Đề xuất]**
- Trang quản lý bộ mẫu, chia sẻ bộ riêng cho người khác, bảng xếp hạng.
- Chỉnh số thẻ mới mỗi ngày, phím tắt, biểu đồ lịch sử học theo ngày, nút xuất dữ liệu cho người học.
- Học khi mất mạng, thông báo nhắc học, app cài từ cửa hàng.
- Ảnh, video, người học tự tải âm thanh lên, tự sinh nội dung bằng AI.
- Trắc nghiệm, điền từ vào câu, hay kiểu học nào khác ngoài lật thẻ và gõ từ.
- Phát âm mẫu cho câu ví dụ (chỉ có cho từ).

**Coi là thất bại nếu**
- Phát sinh chi phí.
- Người này xem hoặc sửa được dữ liệu của người khác.
- Mất hoặc tính sai tiến độ mà người học không biết.

**Giả định cần bạn xác nhận**
- Dạy tiếng Anh cho người Việt.
- Ai có tài khoản Google cũng vào được.

## 2. Các phương án đã cân nhắc

| Phương án | Được | Mất |
|---|---|---|
| **1. Web tĩnh + Supabase (chọn)** | Có sẵn đăng nhập, SQL, quyền truy cập ngay trong database, rất ít code server | Dự án free bị tạm dừng sau 1 tuần không hoạt động |
| 2. Web tĩnh + Firebase | Có sẵn đăng nhập, 1 GB dữ liệu | Dữ liệu dạng tài liệu, thống kê khó hơn, giới hạn lượt đọc/ghi mỗi ngày |
| 3. Cloudflare toàn bộ (D1) | Database 5 GB, tất cả ở một nơi | Phải tự viết API và đăng nhập, dễ sai về bảo mật |

Chọn phương án 1 vì dữ liệu nhiều liên kết và cần ít code nhất. Đây là đề xuất của tôi; duyệt tài liệu này đồng nghĩa với việc bạn chọn nó.

### Tham khảo từ web khác
Đã xem trang công khai của MochiVocab, Study4, Quizlet, Anki, Lingvist, Memrise và Vocabulary.com ngày 2026-12-23, chưa đăng nhập học thử. Áp dụng: biểu đồ độ thuộc (MochiVocab), bộ mẫu theo mục tiêu (Study4), dán danh sách (Quizlet), bốn mức nhớ (Anki), gõ từ (Lingvist). Không chép nội dung hay hình ảnh của họ.

## 3. Công nghệ [Đề xuất]

- **Giao diện:** React, TypeScript, Vite. Build ra file tĩnh.
- **Đặt web:** Cloudflare Pages, tên miền phụ `*.pages.dev`.
- **Dữ liệu và đăng nhập:** Supabase gói Free, đăng nhập Google.
- **Tính ngày ôn:** thư viện `ts-fsrs` (MIT), thuật toán FSRS-6 với tham số mặc định *(ghi rõ khi làm Việc 3)*. Đo ngày 2026-12-23 với thẻ mới: FSRS-6 hẹn 1 phút / 5,5 phút / 10 phút / 8 ngày; FSRS-7 mặc định hẹn 1 phút / 14,3 giờ / 4,8 ngày / 53,9 ngày, quá xa cho người mới học.
- **Phát âm bộ mẫu:** file MP3 giọng người thật từ Wikimedia Commons, đặt cùng web trên Cloudflare Pages nên không chiếm dung lượng Supabase.
- **Phát âm bộ riêng:** giọng đọc tiếng Anh có sẵn của trình duyệt.

Đăng nhập chỉ dùng Google vì email có sẵn của Supabase giới hạn 2 thư/giờ và chỉ gửi cho thành viên dự án.

## 4. Người học thấy gì

### Đăng nhập
Trang giới thiệu ngắn và nút "Tiếp tục với Google". Khi chưa học bộ nào, trang chính dẫn sang danh sách bộ mẫu.

### Trang chính
```
┌──────────────────────────────────┐
│ Chuỗi: 5 ngày                    │
│ Độ thuộc                         │
│  1 ███ 12                        │
│  2 ██ 8                          │
│  3 █████ 21                      │
│  4 ████████ 34                   │
│  5 ██████████ 45                 │
│ 18 thẻ đến hạn · 10 thẻ mới      │
│   [ Lật thẻ ]    [ Gõ từ ]       │
├──────────────────────────────────┤
│ Đang học                         │
│  Giao tiếp cơ bản    Bộ mẫu   12 │
│  Từ ở lớp            Bộ riêng 16 │
│ [+ Tạo bộ từ]   [Xem bộ mẫu]     │
└──────────────────────────────────┘
```
Bấm "Lật thẻ" hoặc "Gõ từ" là vào học ngay theo cách đó.

**Độ thuộc** tính từ độ bền trí nhớ của FSRS, là số ngày ước tính trước khi khả năng nhớ giảm còn 90%. Mỗi tiến độ lưu kèm con số này để database tự đếm, khỏi tải mọi thẻ về máy *(sửa khi lập kế hoạch)*. Các mốc **[Đề xuất]**: mức 1 dưới 3 ngày, mức 2 từ 3, mức 3 từ 7, mức 4 từ 21, mức 5 từ 60 ngày.

### Buổi học: lật thẻ
```
┌──────────────────────────────────┐
│ 7 / 28                       [x] │
│            achieve    [Nghe]     │
│            /əˈtʃiːv/             │
│          [ Lật thẻ ]             │
├──────── sau khi lật ─────────────┤
│       đạt được                   │
│ She achieved her goal.           │
│ [Quên]  [Khó]  [Nhớ]  [Dễ]       │
│ <1 phút  6 phút 10 phút 8 ngày   │
└──────────────────────────────────┘
```
Thời gian dưới mỗi nút chỉ là minh họa; số thật lấy từ `ts-fsrs`.

### Buổi học: gõ từ
```
┌──────────────────────────────────┐
│ 7 / 28                       [x] │
│       đạt được                   │
│       a _ _ _ _ _ _              │
│  [ gõ từ tiếng Anh...  ] [Trả lời]│
│          [ Không nhớ ]           │
├──────── sau khi trả lời ─────────┤
│  Sai. Bạn gõ: acheive            │
│  Đúng: achieve  /əˈtʃiːv/ [Nghe] │
│  She achieved her goal.          │
│          [ Tiếp tục ]            │
└──────────────────────────────────┘
```
- Đúng tính là Nhớ. Sai hoặc "Không nhớ" tính là Quên.
- Cho sẵn chữ cái đầu và số chữ cái, vì một nghĩa tiếng Việt có thể ứng với nhiều từ tiếng Anh.
- Không phân biệt chữ hoa, khoảng trắng thừa và kiểu dấu nháy. Sai một chữ cái vẫn tính là sai.
- **Thẻ mới luôn hiện bằng lật thẻ trước**, vì chưa thể gõ từ mình chưa từng thấy.
- Nếu câu trả lời có dấu tiếng Việt thì không chấm sai mà nhắc tắt bộ gõ và cho gõ lại *(thêm khi lập kế hoạch)*.
- Nút nghe chỉ hiện sau khi trả lời, để không lộ đáp án.
- Hai cách học dùng chung một tiến độ cho mỗi thẻ.

### Quy tắc chung của buổi học

- Thứ tự: thẻ đến hạn trước (quá hạn lâu nhất lên đầu), rồi đến thẻ mới.
- Thẻ mới chia đều cho các bộ đang học: lần lượt mỗi bộ một thẻ, bộ chọn học trước đi trước, trong một bộ thì theo thứ tự của bộ. Bộ nào hết thẻ mới thì nhường chỗ cho bộ khác. **[Bạn]**
- Thẻ mới tối đa **10 thẻ/ngày**, cố định cho mọi người.
- Thẻ được hẹn lại trong vòng 20 phút sẽ quay lại cuối buổi học đó. Hết các thẻ khác thì hiện luôn, không bắt chờ.
- Thoát giữa chừng không mất gì, vì từng lượt ôn được lưu ngay.

### Bộ từ
- Xem, tạo, sửa, xóa bộ riêng và thẻ trong đó. Bộ mẫu chỉ xem và chọn học.
- **Dán danh sách:** mỗi dòng một thẻ, dạng `từ | nghĩa | phiên âm | câu ví dụ`, hoặc dán từ bảng tính (ngăn bằng tab). Chỉ từ và nghĩa là bắt buộc.
- Luôn xem trước khi lưu. Dòng lỗi được chỉ rõ, từ đã có trong bộ bị bỏ qua mặc định.
- Xóa bộ hoặc thẻ phải xác nhận, có nói rõ số thẻ và tiến độ sẽ mất.
- Ngừng học một bộ thì tiến độ vẫn giữ, chọn học lại là tiếp tục.

### Tài khoản
Đăng xuất, và xóa tài khoản cùng toàn bộ dữ liệu.

## 5. Dữ liệu

| Bảng | Nội dung | Ghi chú |
|---|---|---|
| `decks` | tên, mô tả, `owner_id` | `owner_id` trống nghĩa là bộ mẫu |
| `cards` | `deck_id`, từ, nghĩa, phiên âm, ví dụ, thứ tự | Bộ mẫu chỉ lưu một bản dùng chung |
| `enrollments` | người học, bộ từ | Bộ đang học |
| `card_progress` | người học, thẻ, ngày đến hạn, các số của FSRS | Mỗi cặp người học và thẻ có một dòng |
| `daily_stats` | người học, ngày, số lượt ôn, số lần quên, số thẻ mới | Thay cho việc lưu từng lượt ôn |

"Ngày" là ngày trên thiết bị của người học, đổi lúc 0 giờ. Chuỗi ngày chưa bị ngắt nếu hôm nay chưa học nhưng hôm qua có học.

**Đánh đổi:** không lưu từng lượt ôn thì tiết kiệm dung lượng, nhưng sau này không dùng được lịch sử để tinh chỉnh FSRS cho từng người. Chấp nhận ở bản đầu.

### Quyền truy cập
Chặn ngay trong database (Row Level Security), không dựa vào giao diện:
- Bộ mẫu: mọi người học đã đăng nhập được đọc, không ai được ghi qua web.
- Bộ riêng và thẻ trong đó: chỉ chủ sở hữu đọc và ghi.
- `enrollments`, `card_progress`, `daily_stats`: chỉ chính người đó, và chỉ với thẻ hoặc bộ mà họ được xem.

Khóa công khai của Supabase nằm trong web là bình thường. Khóa quản trị không bao giờ có trong web hay trong git.

### Giới hạn để không đầy
- Mỗi người tối đa 50 bộ riêng và 3.000 thẻ tự tạo, database tự chặn.
- Độ dài: từ 100, nghĩa 300, phiên âm 100, ví dụ 500 ký tự.
- Mỗi tiến độ (một người học với một thẻ) chiếm **521 byte**, đo ngày 2026-12-23 trên PGlite với 10.000 dòng `card_progress` vừa thêm, `fsrs` thật, tính cả hai index. Theo số này 500 MB chứa được khoảng **950 người học có tiến độ ở 1.000 thẻ**. Trường hợp xấu, mọi dòng bị sửa đồng loạt 5 lần, là 981 byte, tức khoảng 500 người. Chưa tính nội dung thẻ tự tạo, các bảng khác và phần Supabase tự dùng, nên số thật sẽ thấp hơn.

## 6. Cách chia code

- **Lịch ôn:** nhận tiến độ hiện tại, mức nhớ và thời điểm; trả về tiến độ mới. Bọc `ts-fsrs`, không biết gì về database hay giao diện.
- **Kho dữ liệu:** nơi duy nhất được gọi Supabase, kể cả đăng nhập. Là một nhóm hàm thường, không thêm lớp trung gian; muốn đổi dịch vụ thì viết lại đúng phần này.
- **Nhập danh sách:** nhận đoạn chữ, trả về thẻ hợp lệ và các dòng lỗi.
- **Chấm gõ từ:** một hàm so câu trả lời với từ đúng.
- **Màn hình:** chỉ dùng các phần trên.

Cấu trúc database lưu thành file migration trong dự án.

### Lưu một lượt ôn
Lưu tiến độ và cộng thống kê ngày trong **một** lệnh database, để không có chuyện lưu được một nửa. Lệnh kèm số lượt ôn mà thiết bị đang thấy; nếu thẻ vừa được ôn ở thiết bị khác thì không ghi đè, web tải lại tiến độ mới. Cách này cũng tránh cộng hai lần khi gửi lại do mạng chậm.

### Quy ước viết code
Theo `ponytail` **[Bạn]**: dùng cái có sẵn trước, viết ít code nhất mà vẫn đủ, không làm sẵn cho tương lai. Không bao giờ cắt kiểm tra dữ liệu đầu vào, bảo mật, xử lý lỗi tránh mất dữ liệu và khả năng tiếp cận.

## 7. Bộ mẫu

Mỗi bộ là một file TSV (cột cách nhau bằng tab) trong dự án, để câu ví dụ có dấu phẩy không làm lệch cột *(sửa khi lập kế hoạch, trước là CSV)*. Một lệnh chạy trên máy bạn sẽ nạp file vào Supabase. Mỗi thẻ có mã cố định, nên sửa lỗi chính tả rồi nạp lại không làm mất tiến độ của người học. Lệnh nạp không tự xóa thẻ đã bỏ khỏi file, chỉ báo ra để bạn quyết định.

Bản đầu có **một bộ mẫu "Giao tiếp cơ bản" khoảng 50 thẻ** do tôi soạn nháp, bạn duyệt nội dung trước khi nạp. **[Đề xuất]**

**Mở rộng ngày 2026-12-24 [Bạn]:** thêm 10 bộ mẫu theo lĩnh vực, mỗi bộ 100 thẻ, tổng 11 bộ và 1.050 thẻ. Nghĩa và câu ví dụ do Claude soạn nháp, bạn duyệt trước khi nạp. Phiên âm đổi từ [CMUdict](https://github.com/cmusphinx/cmudict) sang IPA. Chỉ chọn từ có bản ghi dùng được trên Wikimedia Commons.

### Phát âm mẫu
- Mỗi thẻ trong bộ mẫu có file `audio/<mã thẻ>.mp3`, nên database không cần thêm cột.
- Nguồn: Wikimedia Commons. Thử 50 từ giao tiếp thông dụng thì có 46 bản ghi, trong đó 43 theo giấy phép CC BY-SA 3.0 và 3 thuộc phạm vi công cộng. Trung bình 12 KB mỗi file gốc.
- Từ nào không có bản ghi phù hợp thì đổi sang từ khác khi soạn. Lệnh nạp báo lỗi nếu thẻ của bộ mẫu thiếu file âm thanh.
- Web có trang "Nguồn âm thanh" ghi người đọc, giấy phép và đường dẫn gốc của từng file, theo yêu cầu của giấy phép.
- Bộ mẫu dùng giọng Anh-Mỹ, nên phiên âm cũng ghi theo Anh-Mỹ.

## 8. Khi có lỗi

- **Lưu lượt ôn thất bại:** giữ nguyên thẻ, báo "Chưa lưu được" và có nút thử lại. Không tự chuyển thẻ. Người học có thể chọn "Bỏ qua thẻ này" để không bị kẹt *(thêm khi lập kế hoạch)*.
- **Mất mạng hoặc Supabase tạm dừng:** hiện trang báo lỗi dễ hiểu, không hiện trang trắng.
- **Hết phiên đăng nhập:** đưa về trang đăng nhập, xong quay lại chỗ cũ.
- **File phát âm mẫu không tải được:** chuyển sang giọng của trình duyệt.
- **Máy không có giọng tiếng Anh:** ẩn nút nghe ở bộ riêng.
- **Chạm giới hạn số thẻ:** báo rõ giới hạn và số thẻ đang có.

## 9. Kiểm tra

- **Lịch ôn, nhập danh sách, chấm gõ từ, chuỗi ngày, độ thuộc:** test tự động, viết trước code. Có ca đổi ngày và múi giờ.
- **Quyền truy cập:** test với hai người học, chứng minh người A không đọc hay ghi được dữ liệu người B và không ai sửa được bộ mẫu.
- **Lưu lượt ôn:** test gửi trùng và hai thiết bị cùng ôn một thẻ.
- **Luồng chính trên trình duyệt:** tạo bộ, dán danh sách, học hết một buổi bằng cả hai cách, nghe được phát âm mẫu, ở cả cỡ điện thoại và máy tính.
- **Khả năng tiếp cận:** dùng được bằng bàn phím, đủ độ tương phản.

## 10. Rủi ro đã biết

- **Supabase tạm dừng sau 1 tuần không hoạt động.** Bạn khôi phục trong trang quản lý. Không làm cơ chế lách giới hạn này.
- **Gói miễn phí có thể thay đổi.** Bù lại bằng migration, bản sao lưu và việc gom code Supabase vào một chỗ.
- **Gói Free không được coi là có sao lưu tự động.** Bạn nên xuất database định kỳ; kế hoạch sẽ có lệnh cho việc này.
- **Đăng nhập Google** cần bạn tự tạo cấu hình trong Google Cloud. Đã kiểm tra tài liệu Google ngày 2026-12-23: chỉ xin tên, email và ảnh thì không bị giới hạn 100 người và không có màn hình cảnh báo.

## 11. Việc cần bạn tự làm

Tạo tài khoản Supabase, Cloudflare và cấu hình đăng nhập Google. Tôi hướng dẫn từng bước, nhưng không tạo tài khoản hay nhập mật khẩu và khóa bí mật thay bạn.

## 12. Để lại cho lúc lập kế hoạch

Đã quyết trong [kế hoạch code](../plans/2026-12-23-web-tu-vung.md), trừ tên miền phụ cụ thể do bạn chọn khi đưa web lên mạng.

Màu sắc, kiểu chữ và phong cách giao diện; thư viện giao diện; cách chạy test database trên máy; tên miền phụ cụ thể; tên cột chi tiết theo phiên bản `ts-fsrs` được dùng.
