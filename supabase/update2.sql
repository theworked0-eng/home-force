-- HOME FORCE, обновление 2: выполните целиком в SQL Editor после schema.sql (можно повторно).

alter table public.profiles add column if not exists load numeric not null default 1 check (load between 0.6 and 1.6);
grant update (load) on public.profiles to authenticated;

alter table public.workouts add column if not exists client_id uuid;
alter table public.workouts add column if not exists bonus int not null default 0;
create unique index if not exists workouts_client_key on public.workouts (user_id, client_id);

create table if not exists public.follows (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  primary key (user_id, friend_id)
);
alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;

-- серия: перерывы до двух дней отдыха её не прерывают
create or replace function public.streak_of(p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare d date; prev date; n int := 0;
begin
  select (now() at time zone timezone)::date into prev from profiles where id = p_user;
  for d in select distinct day from workouts where user_id = p_user order by day desc loop
    exit when prev - d > 3;
    n := n + 1; prev := d;
  end loop;
  return n;
end $$;
create or replace function public.my_streak() returns int
language sql security definer set search_path = public as $$ select streak_of(auth.uid()) $$;

-- Тренировку можно отправить позже (до 3 дней) и повторно без двойного начисления
drop function if exists public.complete_workout(jsonb);
create or replace function public.complete_workout(p_items jsonb, p_day date default null, p_client uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date; the_day date;
  earned int; used int; bonus_xp int := 0; wid bigint; n int; total int;
begin
  if uid is null then raise exception 'Нужно войти в аккаунт'; end if;
  select (now() at time zone timezone)::date into today from profiles where id = uid for update;
  if today is null then raise exception 'Профиль не найден'; end if;

  if p_client is not null and exists (select 1 from workouts where user_id = uid and client_id = p_client) then
    select xp into total from profiles where id = uid;
    return json_build_object('xp', 0, 'bonus', 0, 'total', total);
  end if;
  the_day := coalesce(p_day, today);
  if the_day > today or the_day < today - 3 then raise exception 'Тренировка слишком старая для сохранения'; end if;

  create temp table _items on commit drop as
    select e.id, least(sum((i->>'value')::int), e.max_value)::int as value, e.xp_per_unit
    from jsonb_array_elements(p_items) i
    join exercises e on e.id = i->>'exercise'
    where (i->>'value')::int > 0
    group by e.id;
  if not exists (select 1 from _items) then raise exception 'Отметьте хотя бы одно упражнение'; end if;

  select floor(sum(value * xp_per_unit))::int into earned from _items;
  select coalesce(sum(xp),0) into used from workouts where user_id = uid and day = the_day;
  earned := greatest(0, least(earned, 400 - used));

  insert into workouts(user_id, day, xp, client_id) values (uid, the_day, earned, p_client) returning id into wid;
  insert into workout_sets select wid, uid, id, value from _items;

  insert into quest_claims select uid, the_day, 'train' on conflict do nothing;
  get diagnostics n = row_count; bonus_xp := bonus_xp + n * 30;
  insert into quest_claims select uid, the_day, 'squats'
    where (select coalesce(sum(s.value),0) from workout_sets s join workouts w on w.id = s.workout_id
           where w.user_id = uid and w.day = the_day and s.exercise_id = 'squat') >= 30
    on conflict do nothing;
  get diagnostics n = row_count; bonus_xp := bonus_xp + n * 20;
  insert into quest_claims select uid, the_day, 'plank'
    where (select coalesce(sum(s.value),0) from workout_sets s join workouts w on w.id = s.workout_id
           where w.user_id = uid and w.day = the_day and s.exercise_id = 'plank') >= 60
    on conflict do nothing;
  get diagnostics n = row_count; bonus_xp := bonus_xp + n * 20;

  update workouts set bonus = bonus_xp where id = wid;
  update profiles set xp = xp + earned + bonus_xp where id = uid returning xp into total;

  insert into achievements(user_id, code)
  select uid, c from (values
    ('first', true),
    ('ten', (select count(*) from workouts where user_id = uid) >= 10),
    ('fifty', (select count(*) from workouts where user_id = uid) >= 50),
    ('streak7', streak_of(uid) >= 7),
    ('push500', (select coalesce(sum(value),0) from workout_sets where user_id = uid and exercise_id like '%pushup') >= 500),
    ('plank120', exists (select 1 from workout_sets where user_id = uid and exercise_id = 'plank' and value >= 120))
  ) a(c, ok) where ok on conflict do nothing;

  drop table _items;
  return json_build_object('xp', earned, 'bonus', bonus_xp, 'total', total);
end $$;

create or replace function public.add_friend(p_nick text)
returns void language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  select id into f from profiles where lower(nickname) = lower(trim(p_nick));
  if f is null then raise exception 'Игрок с таким никнеймом не найден'; end if;
  if f = auth.uid() then raise exception 'Это ваш никнейм'; end if;
  insert into follows values (auth.uid(), f) on conflict do nothing;
end $$;
create or replace function public.remove_friend(p_nick text)
returns void language sql security definer set search_path = public as $$
  delete from follows where user_id = auth.uid()
    and friend_id = (select id from profiles where lower(nickname) = lower(p_nick));
$$;

create or replace function public.board(p_week boolean, p_friends boolean)
returns table(place bigint, nickname text, avatar_url text, xp int, score int, is_me boolean, is_friend boolean)
language sql security definer set search_path = public as $$
  with base as (
    select p.nickname, p.avatar_url, p.xp,
      case when p_week then coalesce((select sum(w.xp + w.bonus) from workouts w where w.user_id = p.id
        and w.day >= date_trunc('week', now() at time zone p.timezone)::date), 0)::int else p.xp end as score,
      p.id = auth.uid() as is_me,
      exists (select 1 from follows f where f.user_id = auth.uid() and f.friend_id = p.id) as is_friend
    from profiles p
  ), r as (
    select rank() over (order by score desc) as place, * from base where not p_friends or is_me or is_friend
  )
  select place, nickname, avatar_url, xp, score, is_me, is_friend from r where place <= 100 or is_me order by place, nickname;
$$;

revoke execute on function public.streak_of(uuid) from public, anon, authenticated;
revoke execute on function public.my_streak(), public.complete_workout(jsonb, date, uuid),
  public.add_friend(text), public.remove_friend(text), public.board(boolean, boolean) from public, anon;
grant execute on function public.my_streak(), public.complete_workout(jsonb, date, uuid),
  public.add_friend(text), public.remove_friend(text), public.board(boolean, boolean) to authenticated;

notify pgrst, 'reload schema';
