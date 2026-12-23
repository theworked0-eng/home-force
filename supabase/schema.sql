-- HOME FORCE: выполните этот файл целиком в Supabase → SQL Editor (один раз).

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (nickname ~ '^[A-Za-zА-Яа-яЁё0-9_]{3,20}$'),
  name text not null check (char_length(name) between 1 and 40),
  age int not null check (age between 13 and 100),
  height_cm int not null check (height_cm between 100 and 250),
  weight_kg numeric not null check (weight_kg between 25 and 300),
  fitness text not null check (fitness in ('beginner','middle','advanced')),
  goal text not null check (goal in ('strength','muscle','endurance','health')),
  max_pushups int not null check (max_pushups between 0 and 500),
  avatar_url text,
  timezone text not null default 'Asia/Bishkek',
  xp int not null default 0,
  created_at timestamptz not null default now()
);
create unique index profiles_nickname_key on public.profiles (lower(nickname));

-- Каталог упражнений: сколько опыта за повтор/секунду и потолок за одну тренировку
create table public.exercises (
  id text primary key,
  xp_per_unit numeric not null,
  max_value int not null
);
insert into public.exercises values
  ('pushup',1,150),('knee_pushup',0.6,150),('wide_pushup',1,100),('narrow_pushup',1.2,100),
  ('bag_curl',0.6,120),('bag_press',0.7,120),('bag_row',0.7,120),
  ('crunch',0.5,200),('plank',0.25,600),('squat',0.5,300),('lunge',0.6,200);

create table public.workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  xp int not null,
  created_at timestamptz not null default now()
);
create index on public.workouts (user_id, day);

create table public.workout_sets (
  workout_id bigint not null references public.workouts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id text not null references public.exercises(id),
  value int not null check (value > 0),
  primary key (workout_id, exercise_id)
);

create table public.quest_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  quest text not null,
  primary key (user_id, day, quest)
);

create table public.achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, code)
);

-- Доступ: каждый видит только свои данные; опыт из приложения изменить нельзя
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.quest_claims enable row level security;
alter table public.achievements enable row level security;

create policy own_read on public.profiles for select using (id = auth.uid());
create policy own_insert on public.profiles for insert with check (id = auth.uid());
create policy own_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy read_all on public.exercises for select using (true);
create policy own_read on public.workouts for select using (user_id = auth.uid());
create policy own_read on public.workout_sets for select using (user_id = auth.uid());
create policy own_read on public.quest_claims for select using (user_id = auth.uid());
create policy own_read on public.achievements for select using (user_id = auth.uid());

revoke insert, update, delete on public.profiles, public.exercises, public.workouts,
  public.workout_sets, public.quest_claims, public.achievements from anon, authenticated;
grant insert (id,nickname,name,age,height_cm,weight_kg,fitness,goal,max_pushups,avatar_url,timezone)
  on public.profiles to authenticated;
grant update (nickname,name,age,height_cm,weight_kg,fitness,goal,max_pushups,avatar_url)
  on public.profiles to authenticated;

-- Завершение тренировки: единственный способ получить опыт
create or replace function public.complete_workout(p_items jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date;
  earned int; used int; bonus int := 0; wid bigint; n int; streak int := 0; d date; prev date;
  total int;
begin
  if uid is null then raise exception 'Нужно войти в аккаунт'; end if;
  -- блокировка строки защищает дневной лимит от параллельных запросов
  select (now() at time zone timezone)::date into today from profiles where id = uid for update;
  if today is null then raise exception 'Профиль не найден'; end if;

  create temp table _items on commit drop as
    select e.id, least(sum((i->>'value')::int), e.max_value)::int as value, e.xp_per_unit
    from jsonb_array_elements(p_items) i
    join exercises e on e.id = i->>'exercise'
    where (i->>'value')::int > 0
    group by e.id;
  if not exists (select 1 from _items) then raise exception 'Отметьте хотя бы одно упражнение'; end if;

  select floor(sum(value * xp_per_unit))::int into earned from _items;
  select coalesce(sum(xp),0) into used from workouts where user_id = uid and day = today;
  earned := greatest(0, least(earned, 400 - used));

  insert into workouts(user_id, day, xp) values (uid, today, earned) returning id into wid;
  insert into workout_sets select wid, uid, id, value from _items;

  -- ежедневные задания (каждое один раз в день)
  insert into quest_claims select uid, today, 'train' on conflict do nothing;
  get diagnostics n = row_count; bonus := bonus + n * 30;
  insert into quest_claims select uid, today, 'squats'
    where (select coalesce(sum(s.value),0) from workout_sets s join workouts w on w.id = s.workout_id
           where w.user_id = uid and w.day = today and s.exercise_id = 'squat') >= 30
    on conflict do nothing;
  get diagnostics n = row_count; bonus := bonus + n * 20;
  insert into quest_claims select uid, today, 'plank'
    where (select coalesce(sum(s.value),0) from workout_sets s join workouts w on w.id = s.workout_id
           where w.user_id = uid and w.day = today and s.exercise_id = 'plank') >= 60
    on conflict do nothing;
  get diagnostics n = row_count; bonus := bonus + n * 20;

  update profiles set xp = xp + earned + bonus where id = uid returning xp into total;

  -- серия: один-два дня отдыха между тренировками её не прерывают
  for d in select distinct day from workouts where user_id = uid order by day desc loop
    exit when prev is not null and prev - d > 3;
    streak := streak + 1; prev := d;
  end loop;

  insert into achievements(user_id, code)
  select uid, c from (values
    ('first', true),
    ('ten', (select count(*) from workouts where user_id = uid) >= 10),
    ('fifty', (select count(*) from workouts where user_id = uid) >= 50),
    ('streak7', streak >= 7),
    ('push500', (select coalesce(sum(value),0) from workout_sets where user_id = uid
                 and exercise_id like '%pushup') >= 500),
    ('plank120', exists (select 1 from workout_sets where user_id = uid
                 and exercise_id = 'plank' and value >= 120))
  ) a(c, ok) where ok on conflict do nothing;

  drop table _items;
  return json_build_object('xp', earned, 'bonus', bonus, 'total', total);
end $$;

create or replace function public.nickname_available(p_nick text)
returns boolean language sql security definer set search_path = public as $$
  select not exists (select 1 from profiles where lower(nickname) = lower(p_nick) and id is distinct from auth.uid());
$$;

-- Рейтинг показывает только никнейм, аватар и опыт
create or replace function public.leaderboard()
returns table(place bigint, nickname text, avatar_url text, xp int, is_me boolean)
language sql security definer set search_path = public as $$
  with r as (select rank() over (order by p.xp desc) as place, p.nickname, p.avatar_url, p.xp,
             p.id = auth.uid() as is_me from profiles p)
  select * from r where place <= 100 or is_me order by place, nickname;
$$;

create or replace function public.delete_account()
returns void language sql security definer set search_path = public as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.complete_workout(jsonb), public.nickname_available(text),
  public.leaderboard(), public.delete_account() from public, anon;
grant execute on function public.complete_workout(jsonb), public.nickname_available(text),
  public.leaderboard(), public.delete_account() to authenticated;

-- Хранилище аватаров: каждый пишет только в свою папку
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars', true, 2097152, array['image/jpeg','image/png','image/webp']);
create policy avatar_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatar_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatar_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatar_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Право на чтение (в новых проектах Supabase не выдаётся автоматически).
-- Какие именно строки видны, по-прежнему ограничивают политики RLS выше.
grant select on public.profiles, public.exercises, public.workouts,
  public.workout_sets, public.quest_claims, public.achievements to authenticated;
