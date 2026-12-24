# Giao diện Vườn cây Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Đổi giao diện web sang đồng cỏ đổi theo giờ, người học tự chỉnh được giờ và hiệu ứng.

**Architecture:** `theme.ts` tính buổi và đặt `data-sky` + `data-theme` trên `<html>`; CSS đổi màu theo hai thuộc tính đó. Một component `Meadow` vẽ cỏ, trời bằng canvas, đặt tuyệt đối ở đầu trang của các màn có cảnh.

**Tech Stack:** React, CSS, Canvas 2D. Không thêm thư viện.

**Spec:** `docs/superpowers/specs/2026-12-24-giao-dien-vuon-cay-design.md`

## Global Constraints

- Chi phí 0đ, không thêm thư viện, không đổi database hay lịch ôn.
- Giờ mặc định: sáng `05:00`, hoàng hôn `16:00`, đêm `18:30`.
- Chữ nhỏ tương phản tối thiểu 4,5:1; chuyển động tắt khi máy bật giảm chuyển động.
- Font giữ nguyên cho tới khi người dùng cho tải Inter Tight.
- Không đưa lên mạng khi chưa được hỏi.

## Review Focus

- `localStorage` bị chặn hoặc `hours` hỏng: web vẫn chạy với giờ mặc định (test ở Task 1).
- Script trong `index.html` lệch với `theme.ts` làm trang chớp sai cảnh (test ở Task 1).
- Người đã lưu `light`/`dark` từ trước: vẫn giữ lựa chọn (test ở Task 1).
- Trình duyệt không có canvas: còn màu nền, không lỗi (các test màn hình chạy trong jsdom).
- Tiêu đề trang chính dài (chưa học bộ nào) trên điện thoại: chữ vẫn nằm trên trời (kiểm trên trình duyệt ở Task 4).

---

### Task 1: Buổi theo giờ và cài đặt

**Files:** Modify `src/theme.ts`, `src/main.tsx`, `index.html`, `src/screens/Account.tsx`; Test `tests/theme.test.ts` (mới), `tests/Home.test.tsx`.

**Interfaces (Produces):**
- `type Theme = 'light' | 'dusk' | 'dark' | null`, `type Sky = 'day' | 'dusk' | 'night'`, `type Hours = { day: string; dusk: string; night: string }`
- `DEFAULT_HOURS`, `skyAt(date: Date, hours?: Hours): Sky`, `currentHours(): Hours`, `setHours(hours: Hours | null): boolean`
- `applyTheme(theme?)`, `setTheme(theme)`, `currentTheme()`, `followClock()`, `effectsOn(): boolean`, `setEffects(on: boolean)`

- [ ] Viết `tests/theme.test.ts`: mốc 04:59/05:00/15:59/16:00/18:29/18:30; `hours` hỏng hoặc sai thứ tự → mặc định; `setHours` từ chối giờ không tăng dần và giữ giá trị cũ; lựa chọn đè lên đồng hồ; script `index.html` cho cùng kết quả với `applyTheme`.
- [ ] Sửa test "chọn nền" trong `tests/Home.test.tsx` thành "Theo giờ"; thêm test ô giờ (lưu, báo lỗi, về mặc định) và Bật/Tắt hiệu ứng.
- [ ] `npx vitest run tests/theme.test.ts tests/Home.test.tsx` → FAIL.
- [ ] Viết code, chạy lại → PASS.

### Task 2: Đồng cỏ

**Files:** Create `src/meadow.ts` (vẽ), `src/Meadow.tsx` (gắn vào trang); Delete `src/Scene.tsx`; Modify `src/Plant.tsx` (bỏ chậu, màu mới).

**Interfaces:**
- Produces: `paintMeadow(canvas, { width, height, horizon, sky, calm, moving }): () => void` (trả hàm dừng); `<Meadow calm?: boolean />`.
- Chân trời = đỉnh phần tử `[data-horizon]`, không có thì 15rem. Chiều cao ≥ màn hình và ≥ đáy `[data-meadow-end]`.
- Không có `CanvasRenderingContext2D` thì không vẽ.

- [ ] Viết theo mẫu đã duyệt trong `preview/giao-dien-dong-co.html` (cỏ, sóng gió, mây, chim 10–22 giây, mặt trời, trăng, sao).
- [ ] `npm run build` → không lỗi.

### Task 3: Màn hình và màu

**Files:** Modify `src/screens/Home.tsx`, `Landing.tsx`, `Study.tsx`, `Practice.tsx`, `Decks.tsx` (nếu cần), `src/styles.css`, `public/favicon.svg`.

- [ ] Trang chính, giới thiệu, học thẻ, học xong có `<Meadow />`; học thẻ và học xong dùng `calm`.
- [ ] Thay toàn bộ màu tím trong `styles.css` theo bảng màu của spec.
- [ ] `npm test` → PASS (giữ nút "Lật thử", "Tiếp tục với Google").

### Task 4: Kiểm và ghi lại

- [ ] `npm test`, `npm run build`.
- [ ] Xem bằng trình duyệt với dữ liệu giả: ba buổi, 1280px và 375px; đo tràn ngang và lỗi console.
- [ ] Thêm mục vào `docs/nhat-ky.md`.
