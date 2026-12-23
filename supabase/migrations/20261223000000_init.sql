-- Tên, từ, nghĩa phải có ký tự nhìn thấy được. Ghi riêng \u00a0 vì \s của PostgreSQL không tính nó là khoảng trắng.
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
  reviews int not null,
  due_at timestamptz not null,
  strength_days real not null,
  fsrs jsonb not null check (length(fsrs::text) <= 2000),
  primary key (learner_id, card_id));

create table daily_stats (
  learner_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  reviews int not null,
  forgotten int not null,
  new_cards int not null,
  primary key (learner_id, day));

create index on decks (owner_id);
create index on cards (deck_id);
create index on enrollments (deck_id);
create index on card_progress (card_id);

-- Quyền truy cập. Policy "for all" chỉ có tác dụng với những lệnh được grant ở dưới.

alter table decks enable row level security;
alter table cards enable row level security;
alter table enrollments enable row level security;
alter table card_progress enable row level security;
alter table daily_stats enable row level security;

create policy "đọc bộ mẫu và bộ của mình" on decks for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "ghi bộ của mình" on decks for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Truy vấn lồng trong policy cũng chịu RLS, nên "select from decks" chỉ thấy bộ đọc được.
create policy "đọc thẻ của bộ đọc được" on cards for select to authenticated
  using (deck_id in (select id from decks));
create policy "ghi thẻ của bộ của mình" on cards for all to authenticated
  using (deck_id in (select id from decks where owner_id = (select auth.uid())))
  with check (deck_id in (select id from decks where owner_id = (select auth.uid())));

create policy "bộ đang học của mình" on enrollments for all to authenticated
  using (learner_id = (select auth.uid()))
  with check (learner_id = (select auth.uid()) and deck_id in (select id from decks));

create policy "tiến độ của mình" on card_progress for all to authenticated
  using (learner_id = (select auth.uid()))
  with check (learner_id = (select auth.uid())
    and exists (select 1 from cards where cards.id = card_progress.card_id));

-- Chặn ngày để không ai ghi thẳng vô số dòng làm đầy database.
create policy "thống kê của mình" on daily_stats for all to authenticated
  using (learner_id = (select auth.uid()))
  with check (learner_id = (select auth.uid())
    and abs(day - (now() at time zone 'utc')::date) <= 1);

revoke all on decks, cards, enrollments, card_progress, daily_stats from public, anon, authenticated;

grant select on decks, cards, enrollments, card_progress, daily_stats to authenticated;
grant insert (name, description), update (name, description), delete on decks to authenticated;
grant insert (deck_id, word, meaning, ipa, example, position), update (word, meaning, ipa, example), delete
  on cards to authenticated;
grant insert (deck_id), delete on enrollments to authenticated;
grant insert, update on card_progress, daily_stats to authenticated;
grant select, insert, update on decks, cards to service_role;

-- Giới hạn mỗi người học. Khóa theo người học để hai lệnh thêm cùng lúc không cùng lọt qua.
-- Nạp bộ mẫu thì auth.uid() là null nên không đếm được bộ nào.

create function limit_decks() returns trigger language plpgsql set search_path = '' as $$
declare
  total int;
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select count(*) into total from public.decks where owner_id = auth.uid();
  if total > 50 then
    raise exception 'limit_decks' using detail = total - (select count(*) from added);
  end if;
  return null;
end $$;

create function limit_cards() returns trigger language plpgsql set search_path = '' as $$
declare
  total int;
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select count(*) into total
    from public.cards join public.decks on decks.id = cards.deck_id where decks.owner_id = auth.uid();
  if total > 3000 then
    raise exception 'limit_cards' using detail = total - (select count(*) from added);
  end if;
  return null;
end $$;

create trigger limit_decks after insert on decks
  referencing new table as added for each statement execute function limit_decks();
create trigger limit_cards after insert on cards
  referencing new table as added for each statement execute function limit_cards();

-- Trả false nếu thẻ đã được ôn ở thiết bị khác hoặc lượt ôn này đã được lưu.
create function save_review(p_card_id uuid, p_expected_reviews int, p_due_at timestamptz, p_strength_days real,
                            p_fsrs jsonb, p_forgot boolean, p_day date) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  if (abs(p_day - (now() at time zone 'utc')::date) <= 1) is not true then
    raise exception 'bad_day';
  end if;

  -- Điều kiện số lượt ôn nằm ngay trong lệnh ghi: lệnh đến sau phải chờ rồi thấy số đã đổi.
  if p_expected_reviews = 0 then
    insert into public.card_progress (learner_id, card_id, reviews, due_at, strength_days, fsrs)
      values (auth.uid(), p_card_id, 1, p_due_at, p_strength_days, p_fsrs)
      on conflict do nothing;
  else
    update public.card_progress
      set reviews = reviews + 1, due_at = p_due_at, strength_days = p_strength_days, fsrs = p_fsrs
      where learner_id = auth.uid() and card_id = p_card_id and reviews = p_expected_reviews;
  end if;
  if not found then
    return false;
  end if;

  insert into public.daily_stats as s (learner_id, day, reviews, forgotten, new_cards)
    values (auth.uid(), p_day, 1, p_forgot::int, (p_expected_reviews = 0)::int)
    on conflict (learner_id, day) do update set
      reviews = s.reviews + 1,
      forgotten = s.forgotten + excluded.forgotten,
      new_cards = s.new_cards + excluded.new_cards;
  return true;
end $$;

create function session_cards(p_day date) returns json
language sql stable security invoker set search_path = '' as $$
  with pool as (
    select c.*, d.owner_id is null as is_sample, p.reviews, p.due_at, p.strength_days, p.fsrs, e.created_at as enrolled_at,
      -- Thẻ mới chia đều: thẻ đầu của mọi bộ, rồi thẻ thứ hai của mọi bộ...
      case when p.due_at is null then
        row_number() over (partition by d.id, p.due_at is null order by c.position, c.id) end as turn
    from public.enrollments e
    join public.decks d on d.id = e.deck_id
    join public.cards c on c.deck_id = d.id
    left join public.card_progress p on p.card_id = c.id and p.learner_id = e.learner_id
    where e.learner_id = (select auth.uid())
  ), queue as (
    select *, row_number() over (partition by due_at is null
      order by due_at, turn, enrolled_at, deck_id, position, id) as n
    from pool
  )
  select coalesce(json_agg(json_build_object(
      'id', id, 'word', word, 'meaning', meaning, 'ipa', ipa, 'example', example, 'is_sample', is_sample,
      'progress', case when due_at is not null then json_build_object(
        'reviews', reviews, 'due_at', due_at, 'strength_days', strength_days, 'fsrs', fsrs) end
    ) order by due_at nulls last, n), '[]')
  from queue
  where due_at <= now()
    or due_at is null and n <= 10 - coalesce(
      (select new_cards from public.daily_stats where learner_id = (select auth.uid()) and day = p_day), 0)
$$;

create function home_summary(p_day date) returns json
language sql stable security invoker set search_path = '' as $$
  with waiting as (
    select c.deck_id, s.progress is null as is_new
    from json_to_recordset(public.session_cards(p_day)) as s (id uuid, progress json)
    join public.cards c on c.id = s.id
  )
  select json_build_object(
    'streak', (
      select count(*) from (
        select day, max(day) over () as last_day, row_number() over (order by day desc) as n
        from public.daily_stats where learner_id = (select auth.uid()) and day <= p_day) d
      where last_day >= p_day - 1 and last_day - day = n - 1),
    'levels', (
      select json_agg(total order by level) from (
        select level, count(p.card_id) as total
        from generate_series(1, 5) as level
        left join public.card_progress p on p.learner_id = (select auth.uid())
          and width_bucket(p.strength_days, array[3, 7, 21, 60]::real[]) + 1 = level
        group by level) l),
    'due', (select count(*) from waiting where not is_new),
    'fresh', (select count(*) from waiting where is_new),
    'decks', (
      select coalesce(json_agg(json_build_object(
          'id', d.id, 'name', d.name, 'is_sample', d.owner_id is null,
          'waiting', (select count(*) from waiting w where w.deck_id = d.id)
        ) order by e.created_at, d.id), '[]')
      from public.enrollments e join public.decks d on d.id = e.deck_id
      where e.learner_id = (select auth.uid())))
$$;

create function delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

revoke all on function limit_decks, limit_cards, save_review, session_cards, home_summary, delete_account
  from public, anon, authenticated;
grant execute on function save_review, session_cards, home_summary, delete_account to authenticated;
