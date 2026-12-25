import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { A, addDeck, as, B, createDb, resetDb } from './db.ts'

const TABLES = ['decks', 'cards', 'enrollments', 'card_progress', 'daily_stats']
const TODAY = `(now() at time zone 'utc')::date`
const SAVE = `select save_review($1, $2, now(), 1, '{}', false, ${TODAY}) as saved`

let db: PGlite
let own: Awaited<ReturnType<typeof addDeck>>
let other: typeof own
let sample: typeof own

beforeAll(async () => { db = await createDb() })
beforeEach(async () => {
  await resetDb(db)
  own = await addDeck(db, A, 'của A', 1)
  other = await addDeck(db, B, 'của B', 1)
  sample = await addDeck(db, null, 'mẫu', 1)
  for (const [learner, deck] of [[A, own], [B, other]] as const) {
    await db.query('insert into enrollments values ($1, $2)', [learner, deck.id])
    await db.query(`insert into card_progress values ($1, $2, 1, now(), 1, '{}')`, [learner, deck.cards[0]])
    await db.query(`insert into daily_stats values ($1, ${TODAY}, 1, 0, 1)`, [learner])
  }
})

const asA = (sql: string, params: unknown[] = []) => as(db, A, () => db.query<any>(sql, params))
const dump = async () => Promise.all(TABLES.map(async (t) => (await db.query(`select * from ${t} order by 1, 2`)).rows))
const count = async (sql: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${sql}`)).rows[0]!.n

/** Lệnh của A không đổi được gì: hoặc bị từ chối, hoặc chạm 0 dòng. */
async function changesNothing(sql: string, params: unknown[]) {
  const before = await dump()
  const result = await asA(sql, params).then((r) => r.affectedRows, (e: Error) => e.message)
  expect(String(result), sql).toMatch(/^0$|row-level security|permission denied/)
  expect(await dump(), sql).toEqual(before)
}

test('A đọc được bộ mẫu và dữ liệu của mình, không thấy gì của B', async () => {
  expect((await asA('select name from decks order by name')).rows).toEqual([{ name: 'của A' }, { name: 'mẫu' }])
  expect((await asA('select word from cards order by word')).rows).toEqual([{ word: 'của A 1' }, { word: 'mẫu 1' }])
  for (const table of ['enrollments', 'card_progress', 'daily_stats'])
    expect((await asA(`select learner_id from ${table}`)).rows, table).toEqual([{ learner_id: A }])
})

test('A không sửa, xóa được bộ và thẻ của B, không thêm được thẻ vào đó', async () => {
  for (const [sql, id] of [
    [`update decks set name = 'x' where id = $1`, other.id],
    ['delete from decks where id = $1', other.id],
    [`update cards set word = 'x' where id = $1`, other.cards[0]],
    ['delete from cards where id = $1', other.cards[0]],
  ] as const) {
    expect((await asA(sql, [id])).affectedRows, sql).toBe(0)
    await changesNothing(sql, [id])
  }
  await expect(asA(`insert into cards (deck_id, word, meaning, position) values ($1, 'x', 'x', 1)`, [other.id]))
    .rejects.toThrow('row-level security')
})

test('A không thêm, sửa, xóa được bộ mẫu và thẻ của nó', async () => {
  await changesNothing(`update decks set name = 'x' where id = $1`, [sample.id])
  await changesNothing('delete from decks where id = $1', [sample.id])
  await changesNothing(`update cards set word = 'x' where id = $1`, [sample.cards[0]])
  await changesNothing('delete from cards where id = $1', [sample.cards[0]])
  await changesNothing(`insert into cards (deck_id, word, meaning, position) values ($1, 'x', 'x', 1)`, [sample.id])
})

test('A không chọn được chủ của bộ, không chuyển được thẻ sang bộ khác', async () => {
  for (const owner of [B, null])
    await expect(asA(`insert into decks (name, owner_id) values ('x', $1)`, [owner])).rejects.toThrow('permission denied')
  await expect(asA('update decks set owner_id = null where id = $1', [own.id])).rejects.toThrow('permission denied')
  const second = await addDeck(db, A, 'bộ hai', 0)
  await expect(asA('update cards set deck_id = $1 where id = $2', [second.id, own.cards[0]])).rejects.toThrow('permission denied')
})

test('A tạo, sửa, xóa được bộ và thẻ của mình, chọn học được bộ mẫu', async () => {
  const { rows } = await asA(`insert into decks (name) values ('mới') returning id, owner_id`)
  expect(rows[0].owner_id).toBe(A)
  await asA(`insert into cards (deck_id, word, meaning, position) values ($1, 'x', 'x', 1)`, [rows[0].id])
  expect((await asA(`update cards set word = 'y' where deck_id = $1`, [rows[0].id])).affectedRows).toBe(1)
  expect((await asA(`update decks set name = 'y' where id = $1`, [rows[0].id])).affectedRows).toBe(1)
  expect((await asA('delete from cards where deck_id = $1', [rows[0].id])).affectedRows).toBe(1)
  expect((await asA('delete from decks where id = $1', [rows[0].id])).affectedRows).toBe(1)
  await asA('insert into enrollments (deck_id) values ($1)', [sample.id])
  expect((await asA('delete from enrollments where deck_id = $1', [sample.id])).affectedRows).toBe(1)
})

test('A không chọn học bộ của B, không lưu được lượt ôn cho thẻ của B', async () => {
  await expect(asA('insert into enrollments (deck_id) values ($1)', [other.id])).rejects.toThrow('row-level security')
  await expect(asA(SAVE, [other.cards[0], 0])).rejects.toThrow('row-level security')
  const before = await dump()
  expect((await asA(SAVE, [other.cards[0], 1])).rows).toEqual([{ saved: false }])
  expect(await dump()).toEqual(before)
})

test('A ghi thẳng vào bảng tiến độ và thống kê cũng không chạm được dữ liệu của B', async () => {
  await changesNothing('update card_progress set reviews = 9 where learner_id = $1', [B])
  await changesNothing('update daily_stats set reviews = 9 where learner_id = $1', [B])
  await changesNothing('delete from enrollments where learner_id = $1', [B])
  await changesNothing('update card_progress set learner_id = $1', [B])
  await changesNothing('update daily_stats set learner_id = $1', [B])
  await changesNothing('update card_progress set card_id = $1', [other.cards[0]])
  await changesNothing(`insert into card_progress values ($1, $2, 1, now(), 1, '{}')`, [B, sample.cards[0]])
  await changesNothing(`insert into card_progress values ($1, $2, 1, now(), 1, '{}')`, [A, other.cards[0]])
  await changesNothing(`insert into daily_stats values ($1, ${TODAY} - 1, 1, 0, 0)`, [B])
})

test('A không ghi được thống kê cho ngày tùy ý để làm đầy database', async () => {
  await expect(asA(`insert into daily_stats values ($1, '2020-01-01', 1, 0, 0)`, [A])).rejects.toThrow('row-level security')
})

test('chưa đăng nhập thì không đọc được bảng nào, không gọi được hàm nào', async () => {
  const anon = (sql: string) => as(db, null, () => db.query(sql), 'anon')
  for (const table of TABLES) await expect(anon(`select * from ${table}`), table).rejects.toThrow('permission denied')
  for (const call of [
    `save_review('${sample.cards[0]}', 0, now(), 1, '{}', false, current_date)`,
    'session_cards(current_date)', 'home_summary(current_date)', 'delete_account()', `choices(array['${sample.cards[0]}']::uuid[])`,
  ]) await expect(anon(`select ${call}`), call).rejects.toThrow('permission denied for function')
})

test('quyền không phụ thuộc quyền mặc định của dự án Supabase', async () => {
  const grants = async (d: PGlite) => (await d.query(`
    select grantee, table_name as name, column_name as part, privilege_type from information_schema.column_privileges
      where table_schema = 'public' and grantee in ('PUBLIC', 'anon', 'authenticated')
    union all
    select grantee, table_name, '', privilege_type from information_schema.table_privileges
      where table_schema = 'public' and grantee in ('PUBLIC', 'anon', 'authenticated')
    union all
    select grantee, routine_name, '', privilege_type from information_schema.routine_privileges
      where routine_schema = 'public' and grantee in ('PUBLIC', 'anon', 'authenticated')
    order by 1, 2, 3, 4`)).rows as { grantee: string; name: string; part: string; privilege_type: string }[]
  const strict = await createDb(false)
  const found = await grants(strict)
  expect(await grants(db)).toEqual(found)
  expect(new Set(found.map((g) => g.grantee))).toEqual(new Set(['authenticated']))
  expect(found.filter((g) => g.privilege_type === 'EXECUTE').map((g) => g.name))
    .toEqual(['choices', 'delete_account', 'home_summary', 'save_review', 'session_cards'])
  expect(found.filter((g) => g.part === '' && g.privilege_type !== 'EXECUTE').map((g) => `${g.name} ${g.privilege_type}`)).toEqual([
    'card_progress INSERT', 'card_progress SELECT', 'card_progress UPDATE',
    'cards DELETE', 'cards SELECT',
    'daily_stats INSERT', 'daily_stats SELECT', 'daily_stats UPDATE',
    'decks DELETE', 'decks SELECT',
    'enrollments DELETE', 'enrollments SELECT',
  ])
  await as(strict, null, () => strict.exec(`
    insert into decks (id, owner_id, name) values ('${A}', null, 'mẫu') on conflict (id) do update set name = excluded.name;
    insert into cards (deck_id, word, meaning, position) values ('${A}', 'x', 'x', 1)`), 'service_role')
  await strict.close()
})

test('bộ riêng thứ 51 bị chặn, bộ mẫu không tính', async () => {
  await db.query(`insert into decks (owner_id, name) select $1, 'bộ' from generate_series(1, 48)`, [A])
  await asA(`insert into decks (name) values ('thứ 50')`)
  await expect(asA(`insert into decks (name) values ('thứ 51')`)).rejects.toMatchObject({ message: 'limit_decks', detail: '50' })
  expect(await count(`decks where owner_id = '${A}'`)).toBe(50)
})

test('vượt 3.000 thẻ thì không thẻ nào được thêm', async () => {
  await db.query(`insert into cards (deck_id, word, meaning, position) select $1, 'x', 'x', n from generate_series(2, 2999) n`, [own.id])
  const add = (n: number) => asA(`insert into cards (deck_id, word, meaning, position)
    select $1, 'x', 'x', n from generate_series(1, $2::int) n`, [own.id, n])
  await expect(add(2)).rejects.toMatchObject({ message: 'limit_cards', detail: '2999' })
  expect(await count(`cards where deck_id = '${own.id}'`)).toBe(2999)
  await add(1)
  await expect(add(1)).rejects.toMatchObject({ message: 'limit_cards', detail: '3000' })
})

test('nạp bộ mẫu bằng service_role không vướng giới hạn', async () => {
  await as(db, null, async () => {
    await db.exec(`insert into decks (owner_id, name) select null, 'mẫu' from generate_series(1, 60)`)
    await db.query(`insert into cards (deck_id, word, meaning, position) select $1, 'x', 'x', n from generate_series(1, 3100) n`, [sample.id])
  }, 'service_role')
  expect(await count('decks where owner_id is null')).toBe(61)
  expect(await count(`cards where deck_id = '${sample.id}'`)).toBe(3101)
})

/** Hai lệnh ghi một giá trị vào một cột: thêm dòng mới và sửa dòng có sẵn của A. */
const writes = (table: 'decks' | 'cards', column: string, value: string) => {
  const row = { ...(table === 'decks' ? { name: 'x' } : { deck_id: own.id, word: 'x', meaning: 'x', position: 1 }), [column]: value }
  const params = Object.values(row)
  return [
    () => asA(`insert into ${table} (${Object.keys(row)}) values (${params.map((_, i) => `$${i + 1}`)})`, params),
    () => asA(`update ${table} set ${column} = $1 where id = $2`, [value, table === 'decks' ? own.id : own.cards[0]]),
  ]
}

test('người học ghi được loại từ nhưng không ghi được câu luyện của bộ mẫu lẫn bộ mình', async () => {
  expect((await asA(`update cards set word_class = 'danh từ' where id = $1`, [own.cards[0]])).affectedRows).toBe(1)
  await expect(asA(`update cards set cloze_example = 'x' where id = $1`, [own.cards[0]])).rejects.toThrow('permission denied')
  await changesNothing(`update cards set word_class = 'x' where id = $1`, [sample.cards[0]])
})

test('nội dung dài đúng bằng mọi giới hạn được nhận', async () => {
  const text = (length: number) => 'ư'.repeat(length)
  await asA('insert into decks (name, description) values ($1, $2)', [text(100), text(500)])
  await asA('insert into cards (deck_id, word, meaning, ipa, example, position) values ($1, $2, $3, $4, $5, 1)',
    [own.id, text(100), text(300), text(100), text(500)])
})

test.each([
  ['decks', 'name', 100], ['decks', 'description', 500],
  ['cards', 'word', 100], ['cards', 'meaning', 300], ['cards', 'ipa', 100], ['cards', 'example', 500], ['cards', 'word_class', 30],
] as const)('%s.%s dài hơn %i ký tự bị từ chối, kể cả khi phần thừa là khoảng trắng', async (table, column, limit) => {
  for (const value of ['x'.repeat(limit + 1), 'x' + ' '.repeat(limit), ' '.repeat(limit) + 'x'])
    for (const write of writes(table, column, value)) await expect(write()).rejects.toThrow('check constraint')
})

test.each([['decks', 'name'], ['cards', 'word'], ['cards', 'meaning']] as const)('%s.%s phải có ký tự nhìn thấy được', async (table, column) => {
  for (const value of ['', '  ', '\t', '\n', '\r\n', '\u00a0', ' \u00a0\t'])
    for (const write of writes(table, column, value))
      await expect(write(), JSON.stringify(value)).rejects.toThrow('check constraint')
})

test('fsrs dài hơn 2.000 ký tự bị từ chối', async () => {
  const update = (length: number) =>
    asA('update card_progress set fsrs = $1', [JSON.stringify({ x: 'x'.repeat(length - '{"x": ""}'.length) })])
  expect((await update(2000)).affectedRows).toBe(1)
  await expect(update(2001)).rejects.toThrow('check constraint')
})
