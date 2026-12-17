-- Supabase 대시보드 → SQL Editor 에 붙여넣고 Run 하세요.
-- 로그인은 Supabase Auth(이메일/비밀번호)가 처리하고, 이 테이블은 일정만 저장합니다.

create table if not exists public.events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 100),
  date        date not null,
  start_time  time,
  end_time    time,
  memo        text check (char_length(memo) <= 1000),
  color       text not null default '#4f7cff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  timestamptz not null default now(),
  check (start_time is null or end_time is null or end_time >= start_time)
);

create index if not exists events_user_date_idx on public.events (user_id, date);

-- 로그인한 사용자(authenticated 역할)에게 테이블 접근 권한 부여 (어떤 행인지는 아래 RLS가 제한)
-- 비로그인(anon)에게는 권한을 주지 않습니다.
grant select, insert, update, delete on public.events to authenticated;

-- 행 수준 보안: 각 사용자는 자기 일정만 보고/만들고/고치고/지울 수 있음
alter table public.events enable row level security;

drop policy if exists "own events select" on public.events;
drop policy if exists "own events insert" on public.events;
drop policy if exists "own events update" on public.events;
drop policy if exists "own events delete" on public.events;

create policy "own events select" on public.events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own events insert" on public.events
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own events update" on public.events
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own events delete" on public.events
  for delete to authenticated using ((select auth.uid()) = user_id);
