import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

export const A = 'aaaaaaaa-0000-4000-8000-000000000000'
export const B = 'bbbbbbbb-0000-4000-8000-000000000000'

const MIGRATIONS = ['20261223000000_init', '20261225000000_word_class']
  .map(name => new URL(`../supabase/migrations/${name}.sql`, import.meta.url))

// Phần Supabase có sẵn, không nằm trong migration.
const SUPABASE = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;`

// Dự án Supabase cũ mặc định cấp hết quyền trên bảng và hàm mới; dự án mới thì không.
const BROAD_DEFAULTS = `
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`

export async function createDb(broadDefaults = true): Promise<PGlite> {
  const db = await PGlite.create()
  await db.exec(SUPABASE)
  if (broadDefaults) await db.exec(BROAD_DEFAULTS)
  for (const file of MIGRATIONS) await db.exec(await readFile(file, 'utf8'))
  return db
}

export async function as<T>(
  db: PGlite, userId: string | null, fn: () => Promise<T>,
  role: 'anon' | 'authenticated' | 'service_role' = 'authenticated',
): Promise<T> {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? ''])
  await db.exec(`set role ${role}`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false)`)
  }
}

/** Xóa sạch dữ liệu, chỉ còn hai người học A và B. */
export async function resetDb(db: PGlite) {
  await db.exec(`truncate auth.users cascade; insert into auth.users values ('${A}'), ('${B}')`)
}

/** Tạo bộ từ bằng quyền quản trị. Thẻ tên `<tên bộ> 1`, `<tên bộ> 2`... */
export async function addDeck(db: PGlite, owner: string | null, name: string, count: number) {
  const deck = await db.query<{ id: string }>(
    'insert into decks (owner_id, name) values ($1, $2) returning id', [owner, name])
  const id = deck.rows[0]!.id
  const cards = await db.query<{ id: string }>(
    `insert into cards (deck_id, word, meaning, position)
     select $1, $2 || ' ' || n, 'nghĩa', n from generate_series(1, $3::int) n returning id`, [id, name, count])
  return { id, cards: cards.rows.map((c) => c.id) }
}
