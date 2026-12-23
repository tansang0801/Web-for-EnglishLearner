# Web học từ vựng

- Thiết kế: `docs/superpowers/specs/2026-12-23-web-tu-vung-design.md`. Thuật ngữ: `GLOSSARY.md`, dùng đúng tên trong đó khi đặt tên code.
- Mọi dịch vụ phải miễn phí.

## Cách làm việc

- Quy trình: superpowers (brainstorming → writing-plans → code → verification-before-completion).
- Viết code: nạp skill `ponytail` (mức full) trước khi viết hoặc sửa code. Ít code nhất mà vẫn đủ, không làm sẵn cho tương lai.
- Test: viết trước cho logic có rẽ nhánh, quyền truy cập và lưu dữ liệu. Thay đổi vặt không cần test.
- Chia phần code: `codebase-design`. Chỉ thêm lớp trung gian khi thật sự có hai cách dùng.
- Thuật ngữ và quyết định lớn: `domain-modeling`. Không tự xóa ADR cũ; hỏi trước.
- Khi các skill mâu thuẫn: yêu cầu của người dùng > bản thiết kế > ponytail > skill khác. Không cắt bảo mật, kiểm tra đầu vào, xử lý lỗi tránh mất dữ liệu, khả năng tiếp cận.
