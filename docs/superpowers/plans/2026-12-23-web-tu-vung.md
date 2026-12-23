# Web học từ vựng: kế hoạch code

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web miễn phí để nhiều người học từ vựng tiếng Anh bằng lật thẻ và gõ từ, có bộ mẫu kèm phát âm và bộ riêng.

**Architecture:** Web tĩnh React gọi thẳng Supabase. Quyền truy cập và mọi phép đếm nằm trong database; phần tính lịch, chấm gõ từ, nhập danh sách là hàm thuần không biết gì về database hay giao diện. Chỉ `src/store.ts` được gọi Supabase.

**Tech Stack:** React 19, TypeScript 7, Vite 8, React Router 8, supabase-js 2, ts-fsrs 6, Vitest 5, PGlite (test database, không cần Docker).

**Spec:** [thiết kế đã duyệt](../specs/2026-12-23-web-tu-vung-design.md), [thuật ngữ](../../../GLOSSARY.md), [ADR 0001](../../adr/0001-dung-supabase.md)

## Global Constraints

- Mọi dịch vụ 0đ: Supabase Free, Cloudflare Pages Free, tên miền `*.pages.dev`.
- Node `>=24.2.0` (`ts-fsrs` 6 cần 24, `import.meta.main` trong `scripts/` cần 24.2; máy đang có 24.18.0).
- Chữ trên giao diện là tiếng Việt, dùng đúng từ trong `GLOSSARY.md`; tên trong code dùng tên tiếng Anh ở đó.
- Giới hạn: 50 bộ riêng, 3.000 thẻ tự tạo mỗi người học; từ 100, nghĩa 300, phiên âm 100, ví dụ 500 ký tự; 10 thẻ mới mỗi ngày.
- Thẻ hẹn lại trong vòng 20 phút quay lại cuối buổi học.
- Không file nào ngoài `src/store.ts` và `scripts/` được import `@supabase/supabase-js`.
- Khóa bí mật chỉ nằm trong `.env.local` (không commit), tên biến không bắt đầu bằng `VITE_`.
- Viết code theo `ponytail` mức full. Không thêm thư viện ngoài danh sách ở Task 1.
- Commit chỉ trên máy, không push, chỉ mang tên người dùng, không thêm dòng đồng tác giả.
- Sau mỗi task ghi một mục ngắn vào `docs/nhat-ky.md`: ngày, làm gì, lệnh kiểm tra, kết quả thật.

## Review Focus

1. **Bộ gõ tiếng Việt đang bật khi gõ từ** ("tree" thành "trê"): không chấm sai, nhắc tắt bộ gõ và cho gõ lại. → Task 2
2. **Thẻ bị xóa ở thiết bị khác khi đang học:** người học đi tiếp được, không kẹt ở nút thử lại. → Task 7
3. **Bấm nút hai lần liên tiếp:** chỉ tính một lượt ôn, không báo nhầm "ôn ở thiết bị khác". → Task 7
4. **Hơn 1.000 thẻ** trong một bộ hoặc đến hạn cùng lúc: không bị cắt âm thầm (Supabase mặc định trả tối đa 1.000 dòng). → Task 4, 5
5. **Đồng hồ thiết bị sai ngày:** báo rõ, không ghi vào sai ngày. → Task 4, 7

## Cấu trúc file

| File | Trách nhiệm |
|---|---|
| `src/answer.ts` | Chấm gõ từ, tạo gợi ý |
| `src/importList.ts` | Đọc danh sách dán vào |
| `src/schedule.ts` | Lịch ôn, bọc `ts-fsrs` |
| `src/session.ts` | Thứ tự thẻ trong buổi học, ngày trên thiết bị |
| `src/store.ts` | Đăng nhập và mọi lệnh gọi Supabase |
| `src/speech.ts` | Phát âm mẫu và giọng trình duyệt |
| `src/useLoad.tsx` | Tải dữ liệu, hiện đang tải và lỗi có nút thử lại |
| `src/App.tsx`, `src/main.tsx`, `src/styles.css` | Khung, đường dẫn, kiểu dáng |
| `src/screens/*.tsx` | Landing, Home, Study, Decks, DeckDetail, Account, AudioCredits |
| `supabase/migrations/20261223000000_init.sql` | Toàn bộ database |
| `samples/decks.json`, `samples/giao-tiep-co-ban.tsv` | Nội dung bộ mẫu |
| `scripts/fetch-audio.ts`, `scripts/load-samples.ts` | Tải phát âm, nạp bộ mẫu |
| `tests/*.test.ts(x)` | Test |

---

### Task 1: Khung dự án

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `.env.example`, `src/main.tsx`, `docs/nhat-ky.md`

**Interfaces:** Produces các lệnh `npm run dev`, `npm test` (`vitest run`), `npm run build` (`tsc --noEmit && vite build`).

- [ ] **Step 1:** `git init`, kiểm `git config user.name` và `user.email` đã có sẵn, không tự đặt.
- [ ] **Step 2:** Cài đúng các gói sau, giữ `package-lock.json`:
  - chạy: `react react-dom react-router @supabase/supabase-js ts-fsrs`
  - phát triển: `vite @vitejs/plugin-react typescript vitest @electric-sql/pglite jsdom @testing-library/react @types/react @types/react-dom @types/node`
- [ ] **Step 3:** `index.html` có `lang="vi"` và thẻ viewport. `tsconfig` bật `strict`. `.gitignore`: `node_modules dist .env.local backups .wrangler supabase/.temp`. `.env.example` có `VITE_SUPABASE_URL=`, `VITE_SUPABASE_KEY=`, `SUPABASE_SECRET_KEY=`.
- [ ] **Step 4:** `npm run build`. Expected: có `dist/index.html`, không lỗi.
- [ ] **Step 5:** Commit `Khởi tạo dự án`.

---

### Task 2: Chấm gõ từ và nhập danh sách

**Files:** Create `src/answer.ts`, `src/importList.ts`; Test `tests/answer.test.ts`, `tests/importList.test.ts`

**Interfaces — Produces:**
```ts
// answer.ts
export function checkAnswer(input: string, word: string): 'correct' | 'wrong' | 'vietnamese'
export function hint(word: string): string
// importList.ts
export type NewCard = { word: string; meaning: string; ipa: string; example: string }
export const LIMITS = { word: 100, meaning: 300, ipa: 100, example: 500 }
export function cardError(card: NewCard): string | null
export function normalizeWord(word: string): string
export function parseList(text: string, existingWords: string[]):
  { cards: NewCard[]; duplicates: string[]; errors: { line: number; reason: string }[] }
```

- [ ] **Step 1: Viết test**
```ts
// answer
expect(checkAnswer('  Give   UP ', 'give up')).toBe('correct')
expect(checkAnswer('don’t', "don't")).toBe('correct')
expect(checkAnswer('acheive', 'achieve')).toBe('wrong')
expect(checkAnswer('', 'achieve')).toBe('wrong')
expect(checkAnswer('trê', 'tree')).toBe('vietnamese')
expect(checkAnswer('đo', 'ddo')).toBe('vietnamese')
expect(checkAnswer('café', 'café')).toBe('correct')
expect(checkAnswer('cafe', 'café')).toBe('wrong')
expect(hint('achieve')).toBe('a _ _ _ _ _ _')
expect(hint('give up')).toBe('g _ _ _   _ _')
expect(hint('well-known')).toBe('w _ _ _ - _ _ _ _ _')
// importList
expect(parseList('achieve | đạt được | /əˈtʃiːv/ | She achieved it.', []).cards)
  .toEqual([{ word: 'achieve', meaning: 'đạt được', ipa: '/əˈtʃiːv/', example: 'She achieved it.' }])
expect(parseList('\uFEFFcat\tcon mèo\r\n\r\ndog\tcon chó\r\n', []).cards.map(c => c.word)).toEqual(['cat', 'dog'])
expect(parseList('cat\ncat | con mèo | a | b | c', []).errors.map(e => e.line)).toEqual([1, 2])
expect(parseList('x'.repeat(101) + ' | nghĩa', []).errors).toHaveLength(1)
const r = parseList('Cat | con mèo\ndog | con chó\nDOG | chó', ['cat'])
expect(r.cards.map(c => c.word)).toEqual(['dog'])
expect(r.duplicates).toEqual(['Cat', 'DOG'])
```
- [ ] **Step 2:** `npx vitest run tests/answer.test.ts tests/importList.test.ts`. Expected: FAIL vì chưa có module.
- [ ] **Step 3: Viết hai file.**
  - `normalizeWord`: NFC, bỏ khoảng trắng thừa, chữ thường, `‘ ’` thành `'`. `checkAnswer` dùng lại hàm này.
  - `'vietnamese'` khi `input` có dấu tiếng Việt (dấu kết hợp sau NFD, hoặc `đ`) mà `word` không có.
  - Dòng có tab thì tách bằng tab, không thì bằng `|`. Dòng trống bỏ qua nhưng vẫn tính số dòng. Quá 4 cột, thiếu từ hoặc nghĩa, quá độ dài đều là lỗi.
- [ ] **Step 4:** Chạy lại lệnh ở Step 2. Expected: PASS.
- [ ] **Step 5:** Commit `Thêm chấm gõ từ và nhập danh sách`.

---

### Task 3: Lịch ôn và buổi học

**Files:** Create `src/schedule.ts`, `src/session.ts`; Test `tests/schedule.test.ts`, `tests/session.test.ts`

**Interfaces — Consumes:** `NewCard`. **Produces:**
```ts
// schedule.ts
export type Rating = 'again' | 'hard' | 'good' | 'easy'
export type Progress = { reviews: number; dueAt: Date; strengthDays: number; fsrs: unknown }
export function review(progress: Progress | null, rating: Rating, now: Date): Progress
export function previewDue(progress: Progress | null, now: Date): Record<Rating, Date>
export function formatInterval(from: Date, to: Date): string
// session.ts
export type SessionCard = NewCard & { id: string; isSample: boolean; progress: Progress | null }
export function advance(queue: SessionCard[], progress: Progress | null, now: Date): SessionCard[]
export function localDay(now: Date): string   // 'YYYY-MM-DD' theo giờ thiết bị
```

- [ ] **Step 1: Viết test** (đặt `process.env.TZ = 'Asia/Saigon'` trong `vite.config.ts`, mục `test.env`)
```ts
const now = new Date('2026-12-23T10:00:00Z')
const mins = (p: Progress) => (p.dueAt.getTime() - now.getTime()) / 60000
expect(mins(review(null, 'again', now))).toBe(1)
expect(mins(review(null, 'good', now))).toBe(10)
expect(mins(review(null, 'easy', now))).toBeGreaterThan(24 * 60)
expect(review(null, 'good', now).reviews).toBe(1)
// Đi qua database (JSON) không làm đổi kết quả
const p = review(null, 'easy', now)
const stored = { ...p, fsrs: JSON.parse(JSON.stringify(p.fsrs)) }
expect(review(stored, 'good', p.dueAt)).toEqual(review(p, 'good', p.dueAt))
// Nhớ đúng hạn thì bền hơn, quên thì kém bền hơn
expect(review(p, 'good', p.dueAt).strengthDays).toBeGreaterThan(p.strengthDays)
expect(review(p, 'again', p.dueAt).strengthDays).toBeLessThan(p.strengthDays)
// Con số trên nút đúng bằng kết quả khi bấm
expect(previewDue(p, p.dueAt).hard).toEqual(review(p, 'hard', p.dueAt).dueAt)
// formatInterval: 30 giây '<1 phút', 6 phút '6 phút', 3 giờ '3 giờ', 8 ngày '8 ngày', 60 ngày '2 tháng', 730 ngày '2 năm'

// session: queue = [a, b]
expect(ids(advance(queue, dueIn(10), now))).toEqual(['b', 'a'])   // quay lại cuối, mang tiến độ mới
expect(ids(advance(queue, dueIn(20), now))).toEqual(['b', 'a'])
expect(ids(advance(queue, dueIn(21), now))).toEqual(['b'])
expect(ids(advance(queue, null, now))).toEqual(['b'])             // bỏ qua, hoặc thẻ đã bị xóa
expect(ids(advance([a], dueIn(1), now))).toEqual(['a'])           // hết thẻ khác thì hiện luôn
expect(localDay(new Date('2026-12-23T16:59:59Z'))).toBe('2026-12-23')
expect(localDay(new Date('2026-12-23T17:00:00Z'))).toBe('2026-12-24')
```
- [ ] **Step 2:** `npx vitest run tests/schedule.test.ts tests/session.test.ts`. Expected: FAIL.
- [ ] **Step 3: Viết hai file.**
  - `const scheduler = await DefaultScheduler({ version: 'FSRS-6' })` ở đầu module. Ghi rõ phiên bản để nâng thư viện không âm thầm đổi thuật toán.
  - `ts-fsrs` 6 dùng `scheduler.newCard/preview/review`; hướng dẫn cũ (`fsrs()`, `createEmptyCard`) không áp dụng.
  - `fsrs` là thẻ do thư viện trả về, lưu nguyên. Trước khi dùng lại, đổi `dueAt` và `lastReviewAt` bằng `new Date(...)`.
  - `strengthDays = card.stability`: với FSRS-6, đây là số ngày trước khi khả năng nhớ còn 90%. Có test đối chiếu bằng `scheduler.model.forgettingCurve(card, card.stability)`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `Thêm lịch ôn và thứ tự buổi học`.

---

### Task 4: Database

**Files:** Create `supabase/migrations/20261223000000_init.sql`, `tests/db.ts`, `tests/access.test.ts`, `tests/functions.test.ts`

**Interfaces — Produces:** các bảng dưới đây và bốn hàm:
```sql
save_review(p_card_id uuid, p_expected_reviews int, p_due_at timestamptz, p_strength_days real,
            p_fsrs jsonb, p_forgot boolean, p_day date) returns boolean  -- false: thiết bị khác đã ôn
session_cards(p_day date) returns json
  -- [{id, word, meaning, ipa, example, is_sample, progress: {reviews, due_at, strength_days, fsrs} | null}]
home_summary(p_day date) returns json
  -- {streak, levels: [n1..n5], due, fresh, decks: [{id, name, is_sample, waiting}]}
delete_account() returns void
```

- [ ] **Step 1: Viết `tests/db.ts`:** `createDb(): Promise<PGlite>` tạo phần Supabase có sẵn (role `anon`, `authenticated`, `service_role` bypassrls; schema `auth`; bảng `auth.users(id uuid primary key)`; hàm `auth.uid()` đọc `request.jwt.claim.sub`), rồi chạy file migration. `as(db, userId, fn)` chạy `fn` với role `authenticated` và người học đó, xong trả lại role cũ.

- [ ] **Step 2: Viết `tests/access.test.ts`.** A và B là hai người học, S là bộ mẫu. Mỗi dòng một test:
  - A đọc được S và bộ của A; không thấy bộ, thẻ, `enrollments`, `card_progress`, `daily_stats` của B (0 dòng).
  - A sửa hoặc xóa bộ và thẻ của B: 0 dòng bị đổi. A thêm thẻ vào bộ của B: lỗi.
  - A thêm, sửa, xóa bộ hoặc thẻ của S: lỗi hoặc 0 dòng, nội dung S không đổi.
  - A tạo bộ với `owner_id` là B hoặc `null`: lỗi. A đổi `deck_id` của thẻ: lỗi.
  - A chọn học bộ của B, hoặc gọi `save_review` với thẻ của B: lỗi.
  - `anon` đọc bất kỳ bảng nào hoặc gọi bất kỳ hàm nào: lỗi.
  - Bộ thứ 51: lỗi có message `limit_decks`. Đang có 2.999 thẻ, thêm một lần 2 thẻ: lỗi `limit_cards`, `detail` là `2999`, vẫn còn đúng 2.999 thẻ.
  - Từ 101 ký tự, từ rỗng, `fsrs` dài hơn 2.000 ký tự: lỗi.

- [ ] **Step 3: Viết `tests/functions.test.ts`.** Mỗi dòng một test:
  - `save_review` thẻ mới với `p_expected_reviews = 0`: `true`, `reviews` = 1, `daily_stats` = `(reviews 1, forgotten 0, new_cards 1)`.
  - Gửi lại y hệt: `false`, `daily_stats` không đổi. Hai lần cùng `p_expected_reviews = 1`: lần đầu `true`, lần sau `false`.
  - `p_forgot = true` cộng `forgotten`; thẻ cũ không cộng `new_cards`.
  - `p_day` lệch quá 1 ngày so với ngày của database: lỗi `bad_day`, không bảng nào đổi.
  - `session_cards`: thẻ quá hạn lâu nhất đứng đầu, rồi thẻ mới lần lượt mỗi bộ một thẻ (bộ chọn học trước đi trước, trong bộ theo `position`, bộ hết thẻ nhường chỗ); tối đa `10 - new_cards` thẻ mới; không có thẻ của bộ không **đang học**; 1.200 thẻ đến hạn trả đủ 1.200.
  - `levels` với `strength_days` 2,9 / 3 / 7 / 21 / 60 là `[1,1,1,1,1]`; tính cả thẻ của bộ đã ngừng học.
  - `streak`: học hôm nay và 2 ngày trước liền nhau là 3; chưa học hôm nay nhưng hôm qua có là 2; bỏ hôm qua và hôm nay là 0; đứt quãng chỉ tính đoạn cuối.
  - Tổng `waiting` của các bộ = `due + fresh` = số thẻ `session_cards` trả về.
  - `delete_account` xóa sạch dữ liệu của A ở cả 5 bảng, dữ liệu B và S còn nguyên.

- [ ] **Step 4:** `npx vitest run tests/access.test.ts tests/functions.test.ts`. Expected: FAIL vì chưa có migration.

- [ ] **Step 5: Viết bảng**
```sql
create table decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid default auth.uid() references auth.users on delete cascade,  -- null: bộ mẫu
  name text not null check (length(name) <= 100 and name ~ '[^\s\u00a0]'),
  description text not null default '' check (length(description) <= 500),
  created_at timestamptz not null default now());
create table cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references decks on delete cascade,
  word text not null check (length(word) <= 100 and word ~ '[^\s\u00a0]'),
  meaning text not null check (length(meaning) <= 300 and meaning ~ '[^\s\u00a0]'),
  ipa text not null default '' check (length(ipa) <= 100),
  example text not null default '' check (length(example) <= 500),
  position int not null);
create table enrollments (
  learner_id uuid not null default auth.uid() references auth.users on delete cascade,
  deck_id uuid not null references decks on delete cascade,
  created_at timestamptz not null default now(),
  primary key (learner_id, deck_id));
create table card_progress (
  learner_id uuid not null default auth.uid() references auth.users on delete cascade,
  card_id uuid not null references cards on delete cascade,
  reviews int not null, due_at timestamptz not null, strength_days real not null,
  fsrs jsonb not null check (length(fsrs::text) <= 2000),
  primary key (learner_id, card_id));
create table daily_stats (
  learner_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null, reviews int not null, forgotten int not null, new_cards int not null,
  primary key (learner_id, day));
-- index: decks(owner_id), cards(deck_id), enrollments(deck_id), card_progress(card_id)
```
- [ ] **Step 6: Viết quyền.** Bật RLS cả 5 bảng. Thu hồi hết quyền bảng và hàm của `public`, `anon`, `authenticated` rồi cấp lại đúng phần cần, vì mặc định của Supabase đang thay đổi giữa dự án cũ và mới:
  - `authenticated`: `select` cả 5 bảng; `decks` insert và update `(name, description)`, delete; `cards` insert `(deck_id, word, meaning, ipa, example, position)`, update `(word, meaning, ipa, example)`, delete; `enrollments` insert `(deck_id)`, delete; `card_progress` và `daily_stats` insert, update.
  - `service_role`: `select, insert, update` trên `decks`, `cards` để nạp bộ mẫu.
  - Policy dùng `(select auth.uid())`. `enrollments` và `card_progress` khi ghi phải kiểm bộ hoặc thẻ đó người học đọc được.
- [ ] **Step 7: Viết giới hạn và hàm.**
  - Hai trigger `after insert ... for each statement` cho 50 bộ và 3.000 thẻ, báo lỗi bằng `raise exception 'limit_cards' using detail = <số thẻ trước khi thêm>`.
  - `save_review`, `session_cards`, `home_summary` là `security invoker` để RLS vẫn áp dụng. `home_summary` đếm từ `session_cards` để hai màn hình không lệch nhau. Độ thuộc: `width_bucket(strength_days, array[3,7,21,60]::real[]) + 1`.
  - `delete_account` là `security definer set search_path = ''`, chỉ xóa `auth.users` có `id = auth.uid()`.
- [ ] **Step 8:** Chạy lại lệnh ở Step 4. Expected: PASS toàn bộ.
- [ ] **Step 9: Đo dung lượng.** Trong PGlite tạo 10.000 dòng `card_progress` bằng `fsrs` thật từ `review()`, lấy `pg_total_relation_size('card_progress') / 10000`. Ghi số đo vào `docs/nhat-ky.md` và thay ước lượng "1 KB (chưa đo)" trong bản thiết kế.
- [ ] **Step 10:** Commit `Thêm database, quyền truy cập và hàm lưu lượt ôn`.

---

### Task 5: Kho dữ liệu, đăng nhập và khung web

**Files:** Create `src/store.ts`, `src/useLoad.tsx`, `src/App.tsx`, `src/styles.css`, `src/screens/Landing.tsx`; Modify `src/main.tsx`; Test `tests/store.test.ts`

**Interfaces — Consumes:** `NewCard`, `Progress`, `SessionCard`, các hàm SQL ở Task 4. **Produces:**
```ts
export type Learner = { id: string; email: string }
export type Deck = { id: string; name: string; description: string; isSample: boolean; enrolled: boolean }
export type Card = NewCard & { id: string }
export type HomeSummary = { streak: number; levels: number[]; due: number; fresh: number;
  decks: { id: string; name: string; isSample: boolean; waiting: number }[] }
export class StoreError extends Error { code: 'limit_decks' | 'limit_cards' | 'bad_day' | 'unknown' }  // message tiếng Việt, hiện thẳng được

export function onLearnerChange(cb: (learner: Learner | null) => void): () => void
export function signIn(): Promise<void>          // Google, quay lại đúng location.href
export function signOut(): Promise<void>
export function deleteAccount(): Promise<void>
export function homeSummary(day: string): Promise<HomeSummary>
export function sessionCards(day: string): Promise<SessionCard[]>
export function saveReview(cardId: string, before: Progress | null, after: Progress, forgot: boolean, day: string): Promise<'saved' | 'stale'>
export function loadProgress(cardId: string): Promise<Progress | null>
export function listDecks(): Promise<Deck[]>
export function getDeck(id: string): Promise<{ deck: Deck; cards: Card[] } | null>
export function createDeck(name: string, description: string): Promise<string>   // tạo rồi chọn học luôn
export function updateDeck(id: string, name: string, description: string): Promise<void>
export function deleteDeck(id: string): Promise<void>
export function countProgress(deckId: string): Promise<number>
export function addCards(deckId: string, cards: NewCard[], firstPosition: number): Promise<void>
export function updateCard(id: string, card: NewCard): Promise<void>
export function deleteCard(id: string): Promise<void>
export function setEnrolled(deckId: string, enrolled: boolean): Promise<void>
// useLoad.tsx
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data?: T; view: ReactNode | null; reload(): void }
```

- [ ] **Step 1: Viết `tests/store.test.ts`** với `fetch` giả truyền qua `global.fetch`:
  - `getDeck` với 1.500 thẻ (máy chủ giả trả 1.000 rồi 500): nhận đủ 1.500.
  - `saveReview` khi hàm trả `false`: `'stale'`. Khi mạng lỗi: ném `StoreError`, message `Chưa kết nối được. Kiểm tra mạng rồi thử lại.`
  - Lỗi `limit_cards` với detail `2999`: message `Mỗi người có tối đa 3.000 thẻ tự tạo, bạn đang có 2.999.`
  - Lỗi `bad_day`: message `Ngày giờ trên thiết bị đang sai. Chỉnh lại rồi thử tiếp.`
- [ ] **Step 2:** `npx vitest run tests/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Viết `store.ts`.** Client dùng `flowType: 'pkce'`. `getDeck` tải theo trang 1.000 bằng `.range()`. `addCards` là một lệnh insert để hoặc lưu hết hoặc không lưu gì. Thiếu biến môi trường thì ném lỗi nêu tên biến.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5: Viết khung web.** Đường dẫn: `/`, `/study/:mode` (`flip` hoặc `type`), `/decks`, `/decks/:id`, `/account`, `/audio-credits` (xem được khi chưa đăng nhập). Chưa đăng nhập thì mọi đường dẫn khác hiện `Landing` mà **không đổi URL**, để đăng nhập xong về đúng chỗ cũ. Có error boundary hiện "Có lỗi xảy ra" và nút tải lại.
- [ ] **Step 6: Kiểu dáng.** Nạp skill `frontend-design:frontend-design` trước. Một file CSS, không thư viện giao diện, chữ hệ thống, một cột rộng tối đa 40rem, nút cao tối thiểu 44px, có sáng và tối theo máy, luôn thấy viền focus, tương phản chữ tối thiểu 4,5:1.
- [ ] **Step 7:** `npm run build`, mở `npm run dev`. Expected: thấy trang giới thiệu, tab đi tới được nút "Tiếp tục với Google".
- [ ] **Step 8:** Commit `Thêm kho dữ liệu, đăng nhập và khung web`.

---

### Task 6: Màn hình bộ từ

**Files:** Create `src/screens/Decks.tsx`, `src/screens/DeckDetail.tsx`; Modify `src/App.tsx`; Test `tests/DeckDetail.test.tsx`

**Interfaces — Consumes:** `store.ts`, `parseList`, `cardError`, `useLoad`.

- [ ] **Step 1: Viết test** (jsdom, giả `../src/store`):
  - Dán 3 dòng gồm 1 đúng, 1 lỗi, 1 trùng: thấy "1 thẻ sẽ được thêm", "Dòng 2: …", "Bỏ qua 1 từ đã có"; `addCards` **chưa** được gọi cho tới khi bấm "Lưu".
  - `addCards` lỗi: hiện message của lỗi, đoạn đã dán vẫn còn trong ô.
  - Bộ mẫu: không có nút sửa, xóa, dán.
  - Xóa bộ 16 thẻ có 5 tiến độ: câu hỏi xác nhận chứa "16 thẻ" và "tiến độ của 5 thẻ"; bấm hủy thì `deleteDeck` không được gọi.
- [ ] **Step 2:** `npx vitest run tests/DeckDetail.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết hai màn hình.** `Decks`: bộ mẫu, bộ riêng, nút tạo bộ, nút "Học bộ này" và "Ngừng học". `DeckDetail`: danh sách thẻ, thêm và sửa thẻ, dán danh sách. Xác nhận bằng `window.confirm`, số tiến độ lấy từ `countProgress`. Từ trùng khi thêm lẻ hoặc sửa thẻ vẫn cho lưu.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `Thêm màn hình bộ từ`.

---

### Task 7: Màn hình học

**Files:** Create `src/speech.ts`, `src/screens/Study.tsx`; Modify `src/App.tsx`; Test `tests/Study.test.tsx`

**Interfaces — Consumes:** `sessionCards`, `saveReview`, `loadProgress`, `review`, `previewDue`, `formatInterval`, `advance`, `localDay`, `checkAnswer`, `hint`. **Produces:**
```ts
export function speak(card: { id: string; word: string; isSample: boolean }): Promise<void>
export function useHasEnglishVoice(): boolean
```

- [ ] **Step 1: Viết test** (jsdom, giả `../src/store`):
  - Lật thẻ: nghĩa chỉ hiện sau khi bấm "Lật thẻ"; bấm "Nhớ" gọi `saveReview` một lần rồi sang thẻ sau.
  - Bấm "Nhớ" hai lần liên tiếp: `saveReview` chỉ được gọi một lần.
  - `saveReview` lỗi: vẫn ở thẻ cũ, thấy "Chưa lưu được", "Thử lại", "Bỏ qua thẻ này". "Thử lại" gửi đúng tiến độ cũ, không tính lại. "Bỏ qua" sang thẻ sau.
  - `'stale'`: gọi `loadProgress`, thấy "Thẻ này đã được ôn ở nơi khác, nên web lấy tiến độ mới và đi tiếp.", sang thẻ sau. Tiến độ tải về trùng `reviews` và `dueAt` với kết quả vừa gửi thì là lượt ôn của chính mình đã lưu: không báo gì. `loadProgress` trả `null`: bỏ thẻ khỏi buổi học.
  - Gõ từ, thẻ đã có tiến độ: không có nút nghe và không thấy từ trước khi trả lời. Đúng thì lưu `good`; sai hoặc "Không nhớ" thì lưu `again` và hiện "Bạn gõ: …", "Đúng: …".
  - Gõ `trê` cho `tree`: thấy "Có vẻ bộ gõ tiếng Việt đang bật", `saveReview` không được gọi, gõ lại được.
  - Gõ từ, thẻ mới: hiện dạng lật thẻ.
  - Hết thẻ: thấy "Xong buổi học" và số thẻ đã ôn. Không có thẻ nào: thấy "Hiện không còn thẻ nào cần học."
- [ ] **Step 2:** `npx vitest run tests/Study.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết `speech.ts`.** Bộ mẫu phát `/audio/<id>.mp3`, lỗi thì chuyển sang giọng trình duyệt. Bộ riêng dùng giọng `en-*`; nghe sự kiện `voiceschanged` vì danh sách giọng tải chậm. Nút nghe của bộ riêng ẩn khi không có giọng tiếng Anh.
- [ ] **Step 4: Viết `Study.tsx`.** Gõ từ: lưu ngay khi trả lời, "Tiếp tục" chỉ bấm được khi đã lưu xong. Ô gõ có `lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"` để bàn phím không gợi ý đáp án. Gợi ý có `aria-label` dạng "Bắt đầu bằng a, 7 chữ cái". Kết quả nằm trong vùng `role="status"`. `now` và `day` lấy lại ở mỗi lượt ôn để qua nửa đêm vẫn đúng ngày.
- [ ] **Step 5:** Chạy lại. Expected: PASS.
- [ ] **Step 6:** Commit `Thêm màn hình học`.

---

### Task 8: Trang chính, tài khoản, nguồn âm thanh

**Files:** Create `src/screens/Home.tsx`, `src/screens/Account.tsx`, `src/screens/AudioCredits.tsx`; Modify `src/App.tsx`; Test `tests/Home.test.tsx`

**Interfaces — Consumes:** `homeSummary`, `signOut`, `deleteAccount`, `/audio/credits.json` (Task 9): `{ word: string; author: string; license: string; licenseUrl: string; source: string }[]`

- [ ] **Step 1: Viết test:** có dữ liệu mẫu thì thấy "Chuỗi: 5 ngày", đủ 5 mức kèm số, "18 thẻ đến hạn · 10 thẻ mới", hai nút học. Không có bộ nào đang học: thấy lời dẫn và link tới `/decks`, không có nút học. `due + fresh = 0`: thấy "Hiện không còn thẻ nào cần học.", không có nút học.
- [ ] **Step 2:** `npx vitest run tests/Home.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết ba màn hình.** Biểu đồ là danh sách có số và thanh CSS, không dùng thư viện. Xóa tài khoản: `window.confirm` nêu rõ mất toàn bộ bộ riêng và tiến độ, không khôi phục được.
- [ ] **Step 4:** `npm test && npm run build`. Expected: tất cả PASS, build không lỗi.
- [ ] **Step 5:** Commit `Thêm trang chính, tài khoản và nguồn âm thanh`.

---

### Task 9: Bộ mẫu "Giao tiếp cơ bản"

**Files:** Create `samples/decks.json` (`[{ id, name, description, file }]`), `samples/giao-tiep-co-ban.tsv` (cột `id`, `word`, `meaning`, `ipa`, `example`), `scripts/fetch-audio.ts`, `scripts/load-samples.ts`, `public/audio/*`; Test `tests/samples.test.ts`

**Interfaces — Consumes:** `parseList`, bảng `decks` và `cards`. **Produces:** `npm run audio`, `npm run load-samples`, `/audio/credits.json`.

- [ ] **Step 1: Soạn nháp 50 thẻ.** Tự viết nghĩa và câu ví dụ, phiên âm Anh-Mỹ, chỉ chọn từ có `En-us-<từ>.ogg` trên Commons. `id` là UUID cố định.
- [ ] **Step 2: DỪNG. Người dùng duyệt nội dung 50 thẻ** và đồng ý tải khoảng 50 file MP3 (ước chừng 600 KB) từ Wikimedia Commons.
- [ ] **Step 3: Viết `tests/samples.test.ts`:** mỗi file mẫu không có lỗi hay từ trùng theo `parseList`; `id` là UUID và không trùng; mỗi thẻ có `public/audio/<id>.mp3` lớn hơn 1 KB và một dòng trong `credits.json` đủ 5 trường. Chạy: `npx vitest run tests/samples.test.ts`. Expected: FAIL vì chưa có âm thanh.
- [ ] **Step 4: Viết `fetch-audio.ts`.** Hỏi API Commons (`prop=videoinfo`, `viprop=url|extmetadata|derivatives`) lấy tác giả, giấy phép, đường dẫn (bản MP3 là mục `derivatives` có `transcodekey` là `mp3`; `prop=imageinfo` chỉ trả đường dẫn OGG); tải bản MP3 có sẵn của Commons, không sửa file. Chỉ nhận CC BY, CC BY-SA, CC0 hoặc phạm vi công cộng; gặp loại khác thì dừng và báo tên từ. User-Agent chung chung, không có thông tin cá nhân. File đã có thì bỏ qua.
- [ ] **Step 5: Viết `load-samples.ts`.** Kiểm giống Step 3 trước khi nạp. `upsert` theo `id` với `owner_id = null`. Thẻ có trong database mà không có trong file: in danh sách, **không xóa**. Cả hai script chạy thẳng bằng Node 24 (chạy được TypeScript): `node scripts/fetch-audio.ts` không cần `.env.local`, `node --env-file-if-exists=.env.local scripts/load-samples.ts` thì đọc nó; import file trong `src` phải ghi đuôi `.ts`, bật `allowImportingTsExtensions`.
  Một id thẻ thuộc về một từ mãi mãi (đổi từ thì cấp id mới; sửa nghĩa, phiên âm, ví dụ thì giữ id): cả hai script dừng nếu thấy khác.
- [ ] **Step 6:** `npm run audio`, rồi chạy lại test. Expected: PASS. Nghe thử 5 file.
- [ ] **Step 7:** Commit `Thêm bộ mẫu Giao tiếp cơ bản`.

---

### Task 10: Đưa lên mạng và kiểm tra thật

**Files:** Create `README.md` (cách chạy, nạp bộ mẫu, đưa lên mạng, sao lưu, khôi phục khi Supabase tạm dừng), `supabase/config.toml` (bằng `npx supabase init`)

- [ ] **Step 1: Người dùng tự làm, có hướng dẫn từng bước:**
  1. Tạo dự án Supabase Free. Chép URL và khóa `sb_publishable_…`, `sb_secret_…` vào `.env.local`.
  2. Google Cloud: ứng dụng loại **External**, chuyển sang **In production**, chỉ dùng quyền `openid`, email, profile. Tài liệu Google ghi rằng với các quyền này người dùng không gặp màn hình cảnh báo và không bị giới hạn 100 người.
  3. Dán Client ID và Secret vào Supabase, bật đăng nhập Google, tắt đăng nhập bằng email.
  4. Tạo tài khoản Cloudflare; chạy `npx supabase login` và `npx wrangler login`.
- [ ] **Step 2:** `npx supabase link`, xem trước bằng `npx supabase db push --remote --dry-run`, rồi `npx supabase db push --remote`. Kiểm cờ lệnh bằng `--help` vì CLI 3 khác bản cũ.
- [ ] **Step 3:** `npm run load-samples`. Expected: 1 bộ, 50 thẻ. Chạy lại lần hai vẫn 50.
- [ ] **Step 4: Kiểm quyền trên Supabase thật.** Gọi API chỉ với khóa công khai, không đăng nhập: cả 5 bảng và 4 hàm đều bị từ chối.
- [ ] **Step 5:** `npm run build`, `npx wrangler pages project create hoc-tu-vung --production-branch main`, `npx wrangler pages deploy dist --project-name hoc-tu-vung --branch main`. Thêm `https://<tên>.pages.dev/**` và `http://localhost:5173/**` vào danh sách chuyển hướng của Supabase. Kiểu tải lên trực tiếp này không chuyển sang tự động theo GitHub được; muốn đổi phải tạo dự án mới và địa chỉ web sẽ khác.
- [ ] **Step 6: Kiểm luồng chính** trên web thật, cỡ 375px và 1280px, người dùng tự đăng nhập Google:
  - chọn học bộ mẫu, nghe được phát âm; tạo bộ, dán danh sách; học hết một buổi bằng lật thẻ rồi bằng gõ từ; số ở trang chính khớp.
  - học hết một buổi chỉ bằng bàn phím; mở thẳng `/decks` không lỗi 404.
  - tắt mạng khi đang học: thấy "Chưa lưu được", bật lại rồi thử lại thì lưu đúng một lần.
  - tài khoản Google thứ hai không thấy bộ riêng của tài khoản đầu; xóa tài khoản thứ hai chạy được.
- [ ] **Step 7: Sao lưu.** `npm run backup` gọi `supabase db dump` phần dữ liệu ra `backups/<ngày-giờ>.sql`. Lệnh này cần mở Docker Desktop. File có dữ liệu cá nhân nên không commit. Expected: file có đủ 50 thẻ mẫu.
- [ ] **Step 8:** Ghi kết quả thật vào `docs/nhat-ky.md`, commit `Hoàn tất bản đầu`.
