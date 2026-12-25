-- Loại từ, câu luyện và đáp án nhiễu cho Học theo bậc. Chỉ thêm, không đụng dữ liệu cũ.
alter table cards
  add column word_class text not null default '' check (length(word_class) <= 30),
  add column cloze_example text not null default '' check (length(cloze_example) <= 500);

-- cloze_example chỉ bộ mẫu có, nên người học không được ghi.
grant insert (word_class), update (word_class) on cards to authenticated;

create or replace function session_cards(p_day date) returns json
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
      'id', id, 'word', word, 'meaning', meaning, 'ipa', ipa, 'example', example,
      'word_class', word_class, 'cloze_example', cloze_example, 'is_sample', is_sample,
      'progress', case when due_at is not null then json_build_object(
        'reviews', reviews, 'due_at', due_at, 'strength_days', strength_days, 'fsrs', fsrs) end
    ) order by due_at nulls last, n), '[]')
  from queue
  where due_at <= now()
    or due_at is null and n <= 10 - coalesce(
      (select new_cards from public.daily_stats where learner_id = (select auth.uid()) and day = p_day), 0)
$$;

-- Mỗi thẻ tối đa 8 thẻ khác cùng bộ, cùng loại từ xếp trước. md5 với ngày để hôm sau đổi đáp án.
create function choices(p_ids uuid[]) returns json
language sql stable security invoker set search_path = '' as $$
  select coalesce(json_object_agg(c.id, (
    select coalesce(json_agg(json_build_object('word', o.word, 'meaning', o.meaning)), '[]')
    from (
      select x.word, x.meaning from public.cards x
      where x.deck_id = c.deck_id and x.id <> c.id
      order by (x.word_class = c.word_class) desc, md5(x.id::text || c.id::text || current_date::text)
      limit 8
    ) o
  )), '{}')
  from public.cards c where c.id = any(p_ids)
$$;

revoke all on function choices from public, anon, authenticated;
grant execute on function choices to authenticated;
