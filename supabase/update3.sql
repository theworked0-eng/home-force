-- HOME FORCE, обновление 3: общий чат. Выполните после update2.sql (можно повторно).
-- Только добавляет новое: существующие данные не меняются.

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  client_id uuid not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, client_id)
);
create index if not exists messages_user_time on public.messages (user_id, created_at);

create table if not exists public.message_reports (
  message_id bigint not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create table if not exists public.blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  primary key (user_id, blocked_id)
);

-- Напрямую к таблицам доступа нет: только через функции ниже
alter table public.messages enable row level security;
alter table public.message_reports enable row level security;
alter table public.blocks enable row level security;
revoke all on public.messages, public.message_reports, public.blocks from anon, authenticated;

-- Наружу отдаются только никнейм, аватар и текст. Три жалобы скрывают сообщение у всех.
create or replace function public.chat_list(p_before bigint default null)
returns table(id bigint, nickname text, avatar_url text, body text, created_at timestamptz, is_me boolean)
language sql security definer set search_path = public as $$
  select m.id, p.nickname, p.avatar_url, m.body, m.created_at, m.user_id = auth.uid()
  from messages m join profiles p on p.id = m.user_id
  where exists (select 1 from profiles me where me.id = auth.uid())
    and m.deleted_at is null
    and (p_before is null or m.id < p_before)
    and not exists (select 1 from blocks b where b.user_id = auth.uid() and b.blocked_id = m.user_id)
    and not exists (select 1 from message_reports r where r.message_id = m.id and r.user_id = auth.uid())
    and (select count(*) from message_reports r where r.message_id = m.id) < 3
  order by m.id desc limit 50;
$$;

create or replace function public.chat_send(p_body text, p_client uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); txt text := btrim(p_body, E' \n\r\t');
begin
  -- блокировка строки не даёт обойти ограничение частоты параллельными запросами
  perform 1 from profiles where id = uid for update;
  if not found then raise exception 'Сначала заполните профиль'; end if;
  if exists (select 1 from messages where user_id = uid and client_id = p_client) then return; end if;
  if txt is null or txt = '' then raise exception 'Напишите сообщение'; end if;
  if char_length(txt) > 500 then raise exception 'Сообщение длиннее 500 знаков'; end if;
  if (select count(*) from messages where user_id = uid and created_at > now() - interval '1 minute') >= 10
    then raise exception 'Слишком часто. Подождите минуту'; end if;
  insert into messages(user_id, body, client_id) values (uid, txt, p_client);
end $$;

create or replace function public.chat_delete(p_id bigint)
returns void language sql security definer set search_path = public as $$
  update messages set deleted_at = now() where id = p_id and user_id = auth.uid();
$$;

create or replace function public.chat_report(p_id bigint)
returns void language sql security definer set search_path = public as $$
  insert into message_reports(message_id, user_id)
  select m.id, p.id from messages m, profiles p
  where m.id = p_id and p.id = auth.uid() and m.user_id <> p.id
  on conflict do nothing;
$$;

create or replace function public.chat_block(p_id bigint)
returns void language sql security definer set search_path = public as $$
  insert into blocks(user_id, blocked_id)
  select p.id, m.user_id from messages m, profiles p
  where m.id = p_id and p.id = auth.uid() and m.user_id <> p.id
  on conflict do nothing;
$$;

create or replace function public.chat_blocked() returns int
language sql security definer set search_path = public as $$
  select count(*)::int from blocks where user_id = auth.uid();
$$;
create or replace function public.chat_unblock_all() returns void
language sql security definer set search_path = public as $$
  delete from blocks where user_id = auth.uid();
$$;

revoke execute on function public.chat_list(bigint), public.chat_send(text, uuid), public.chat_delete(bigint),
  public.chat_report(bigint), public.chat_block(bigint), public.chat_blocked(), public.chat_unblock_all() from public, anon;
grant execute on function public.chat_list(bigint), public.chat_send(text, uuid), public.chat_delete(bigint),
  public.chat_report(bigint), public.chat_block(bigint), public.chat_blocked(), public.chat_unblock_all() to authenticated;

notify pgrst, 'reload schema';
