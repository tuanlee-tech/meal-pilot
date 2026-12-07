-- MealPilot — Supabase Cloud Sync Migration
-- Hướng dẫn chạy nhanh trên Supabase Dashboard:
-- 1. Mở Supabase Project -> chọn "SQL Editor" ở thanh bên trái -> bấm "New query".
-- 2. Dán toàn bộ nội dung file này vào trình soạn thảo và bấm "Run" (Cmd/Ctrl + Enter).
-- 3. Kiểm tra bảng `public.user_app_states` đã bật RLS với 4 policy theo `auth.uid() = user_id`.

create table if not exists public.user_app_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1,
  state jsonb not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.user_app_states is
  'Snapshot trạng thái ứng dụng MealPilot cô lập theo từng user_id với Row-Level Security.';

create or replace function public.handle_user_app_states_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_user_app_states_updated_at on public.user_app_states;
create trigger trg_user_app_states_updated_at
  before update on public.user_app_states
  for each row
  execute function public.handle_user_app_states_updated_at();

alter table public.user_app_states enable row level security;

drop policy if exists "user_app_states_select_own" on public.user_app_states;
create policy "user_app_states_select_own"
  on public.user_app_states
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_app_states_insert_own" on public.user_app_states;
create policy "user_app_states_insert_own"
  on public.user_app_states
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_app_states_update_own" on public.user_app_states;
create policy "user_app_states_update_own"
  on public.user_app_states
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_app_states_delete_own" on public.user_app_states;
create policy "user_app_states_delete_own"
  on public.user_app_states
  for delete
  to authenticated
  using (auth.uid() = user_id);
