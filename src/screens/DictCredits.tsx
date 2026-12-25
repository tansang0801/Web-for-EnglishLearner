// Repo để riêng tư, nên kèm mã chuyển đổi vào web: dữ liệu theo GPL thì người dùng phải xem được mã.
import buildDict from '../../scripts/build-dict.ts?url&no-inline'
import dict from '../dict.ts?url&no-inline'

export const DictCredits = () => (
  <>
    <h1>Nguồn từ điển</h1>
    <p>Phần Tra từ ghép từ hai nguồn mở. Bấm “Nguồn” ở cuối mỗi mục từ để xem nghĩa lấy từ đâu.</p>

    <h2>Bộ Hồ Ngọc Đức</h2>
    <p>
      Từ điển Anh–Việt và Việt–Anh của Free Vietnamese Dictionary Project (© 1997–2003) và Open Vietnamese Dictionary
      Project (© 2007), bản đóng gói năm 2008 tải
      từ <a href="https://sourceforge.net/projects/ovdp/" rel="noreferrer">sourceforge.net/projects/ovdp</a>, phát hành
      theo <a href="/dict/GPL-3.0.txt">giấy phép GPL</a>, không kèm bảo đảm nào.
    </p>

    <h2>Wiktionary</h2>
    <p>
      Phần tiếng Việt của <a href="https://en.wiktionary.org/wiki/Category:Vietnamese_lemmas" rel="noreferrer">Wiktionary tiếng Anh</a>,
      do cộng đồng Wiktionary soạn, theo giấy
      phép <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.vi" rel="noreferrer">CC BY-SA 4.0</a>. Bản trích ngày 30/10/2026
      lấy từ <a href="https://kaikki.org/dictionary/Vietnamese/" rel="noreferrer">kaikki.org</a>.
    </p>

    <h2>Đã thay đổi gì</h2>
    <p>
      Web đổi ký hiệu phiên âm sang IPA, bỏ mục trống, nối dạng biến đổi về từ gốc, ghép hai nguồn, và đảo chiều Wiktionary để
      có thêm từ tương ứng tiếng Việt. Dữ liệu đã chuyển đổi nằm trong thư mục <code>/dict</code> của web; mã chuyển đổi
      gồm <a href={buildDict} download="build-dict.ts">build-dict.ts</a> và phần chuẩn hóa chữ dùng
      chung <a href={dict} download="dict.ts">dict.ts</a>, cũng theo giấy phép GPL.
    </p>

    <h2>Phát âm</h2>
    <p>
      Bản ghi giọng người thật lấy trực tiếp từ <a href="https://commons.wikimedia.org/" rel="noreferrer">Wikimedia Commons</a>; tên
      người đọc và giấy phép nằm trong phần “Nguồn” ở cuối mục từ. Từ không có bản ghi thì trình duyệt tự đọc.
    </p>
  </>
)
