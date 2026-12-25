export function Privacy() {
  return (
    <>
      <h1>Quyền riêng tư</h1>
      <p className="muted">Cập nhật ngày 25/12/2026.</p>
      <p>Học từ vựng là web miễn phí giúp học từ tiếng Anh. Trang này nói web giữ những gì về bạn, để làm gì và cách xóa.</p>

      <h2>Web lưu gì</h2>
      <ul>
        <li>
          <strong>Từ tài khoản Google:</strong> email, tên, ảnh đại diện (đường dẫn) và mã tài khoản.
          Web dùng để nhận ra bạn khi đăng nhập. Web không nhận mật khẩu và không xem được Gmail, Drive hay danh bạ.
        </li>
        <li><strong>Từ việc học:</strong> bộ từ và thẻ bạn tạo, bộ đang học, tiến độ từng thẻ, số lượt ôn mỗi ngày.</li>
        <li>
          <strong>Thông tin kỹ thuật:</strong> địa chỉ IP, loại trình duyệt và thời điểm đăng nhập hay truy cập,
          do các dịch vụ bên dưới ghi lại để vận hành và bảo mật.
        </li>
        <li><strong>Trên máy của bạn:</strong> trình duyệt giữ phiên đăng nhập để bạn không phải đăng nhập lại, và nền sáng hay tối bạn chọn. Web không có quảng cáo và không theo dõi bạn trên web khác.</li>
      </ul>

      <h2>Ai xem được</h2>
      <ul>
        <li>Người học khác không xem được bộ riêng, tiến độ hay email của bạn.</li>
        <li>Người quản lý web truy cập được dữ liệu để sửa lỗi, sao lưu và khôi phục.</li>
        <li>
          Dữ liệu nằm trên <a href="https://supabase.com/privacy" rel="noreferrer">Supabase</a>, trang web đặt
          trên <a href="https://www.cloudflare.com/privacypolicy/" rel="noreferrer">Cloudflare</a>, đăng nhập
          qua <a href="https://policies.google.com/privacy" rel="noreferrer">Google</a>.
        </li>
        <li>Thẻ bạn tạo được đọc bằng giọng của trình duyệt. Tùy trình duyệt, từ cần đọc có thể được gửi tới hãng làm ra trình duyệt đó.</li>
        <li>
          Khi bạn tra từ, web hỏi <a href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy" rel="noreferrer">Wikimedia</a> xem
          có bản ghi phát âm không, nên Wikimedia nhận được từ tiếng Anh đang tra và địa chỉ IP của bạn. Web không lưu các từ bạn đã tra.
        </li>
        <li>Ngoài những bên trên, web không bán và không chia sẻ dữ liệu của bạn cho ai.</li>
      </ul>

      <h2>Giữ bao lâu và cách xóa</h2>
      <p>
        Dữ liệu được giữ tới khi bạn xóa. Vào <strong>Tài khoản</strong>, bấm <strong>Xóa tài khoản</strong>: tài khoản,
        bộ riêng và tiến độ bị xóa ngay khỏi web, không lấy lại được. Bản sao lưu đã tạo trước đó và nhật ký kỹ thuật
        của các dịch vụ trên có thể còn giữ thông tin cũ thêm một thời gian.
      </p>
      <p>
        Bạn cũng có thể gỡ quyền của web trong <a href="https://myaccount.google.com/connections" rel="noreferrer">tài khoản Google</a>.
        Việc đó chỉ ngắt kết nối với Google, không xóa dữ liệu trên web.
      </p>

      <h2>Liên hệ</h2>
      <p>Email liên hệ hiện ở màn hình đăng nhập của Google, khi bạn bấm vào tên hoặc địa chỉ của web.</p>
    </>
  )
}
