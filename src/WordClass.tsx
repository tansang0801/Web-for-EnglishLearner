const SHORT: Record<string, string> = {
  'danh từ': 'n', 'động từ': 'v', 'tính từ': 'a', 'trạng từ': 'adv', 'giới từ': 'prep', 'thán từ': 'int',
  'cụm danh từ': 'n phr', 'danh từ số nhiều': 'n pl',
}
const shorten = (value: string) => value.replace(/[()]/g, '').split(',').map(v => SHORT[v.trim().toLowerCase()] ?? v.trim()).join(', ')

// Chỉ đổi cách hiện: dữ liệu vẫn lưu tên đầy đủ. Trình đọc màn hình đọc tên đầy đủ vì "(n)" nghe không hiểu.
export const WordClass = ({ value }: { value: string }) => value ? (
  <span className="word-class" title={value}>
    <span aria-hidden="true">({shorten(value)})</span>
    <span className="hidden">{value}</span>
  </span>
) : null
