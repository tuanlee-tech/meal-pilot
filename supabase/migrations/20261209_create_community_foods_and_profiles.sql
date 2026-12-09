-- MealPilot — Community Sharing Migration (Ticket 01: Hồ sơ công khai & Món cộng đồng)
-- Hướng dẫn chạy nhanh trên Supabase Dashboard:
-- 1. Mở Supabase Project -> chọn "SQL Editor" ở thanh bên trái -> bấm "New query".
-- 2. Dán toàn bộ nội dung file này vào trình soạn thảo và bấm "Run" (Cmd/Ctrl + Enter).
-- 3. Kiểm tra các bảng `public.public_profiles`, `public.community_foods`, `public.community_food_versions`
--    đã được tạo và bật Row-Level Security (RLS) đầy đủ.

create table if not exists public.public_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (
    char_length(btrim(display_name)) between 1 and 50
    and position('@' in display_name) = 0
  ),
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.public_profiles is
  'Hồ sơ công khai tối thiểu của Người đóng góp (chỉ tên hiển thị và ảnh đại diện, tuyệt đối không lưu email).';

create table if not exists public.community_foods (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.public_profiles(user_id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'archived', 'hidden', 'removed')),
  latest_version integer not null default 1 check (latest_version >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.community_foods is
  'Mục lục Món cộng đồng với trạng thái vòng đời (active, archived, hidden, removed) và số phiên bản mới nhất.';

create index if not exists idx_community_foods_status_updated_at
  on public.community_foods (status, updated_at desc);

create index if not exists idx_community_foods_owner_id
  on public.community_foods (owner_id);

create table if not exists public.community_food_versions (
  community_id uuid not null references public.community_foods(id) on delete cascade,
  version integer not null check (version >= 1),
  payload jsonb not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (community_id, version)
);

comment on table public.community_food_versions is
  'Lịch sử phiên bản chỉ ghi thêm (append-only) cho từng Món cộng đồng, nhúng bản sao các Nguyên liệu thành phần.';

create or replace function public.handle_community_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_public_profiles_updated_at on public.public_profiles;
create trigger trg_public_profiles_updated_at
  before update on public.public_profiles
  for each row
  execute function public.handle_community_updated_at();

drop trigger if exists trg_community_foods_updated_at on public.community_foods;
create trigger trg_community_foods_updated_at
  before update on public.community_foods
  for each row
  execute function public.handle_community_updated_at();

-- Row-Level Security (RLS)
alter table public.public_profiles enable row level security;
alter table public.community_foods enable row level security;
alter table public.community_food_versions enable row level security;

-- public_profiles: người dùng đã xác thực được đọc; chỉ chủ sở hữu được ghi/cập nhật
drop policy if exists "public_profiles_select_authenticated" on public.public_profiles;
create policy "public_profiles_select_authenticated"
  on public.public_profiles
  for select
  to authenticated
  using (true);

drop policy if exists "public_profiles_insert_own" on public.public_profiles;
create policy "public_profiles_insert_own"
  on public.public_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "public_profiles_update_own" on public.public_profiles;
create policy "public_profiles_update_own"
  on public.public_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- community_foods: người dùng đã xác thực được đọc (duyệt lọc status = 'active', tra cứu theo ID đọc được mọi trạng thái);
-- chỉ chủ sở hữu được tạo/cập nhật (active/archived), không cho xóa cứng (soft-archive).
drop policy if exists "community_foods_select_authenticated" on public.community_foods;
create policy "community_foods_select_authenticated"
  on public.community_foods
  for select
  to authenticated
  using (true);

drop policy if exists "community_foods_insert_own" on public.community_foods;
create policy "community_foods_insert_own"
  on public.community_foods
  for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and status in ('active', 'archived')
  );

drop policy if exists "community_foods_update_own" on public.community_foods;
create policy "community_foods_update_own"
  on public.community_foods
  for update
  to authenticated
  using (
    auth.uid() = owner_id
    and status in ('active', 'archived')
  )
  with check (
    auth.uid() = owner_id
    and status in ('active', 'archived')
  );

-- community_food_versions: append-only (chỉ đọc & thêm mới bởi chủ sở hữu món, không sửa/xóa)
drop policy if exists "community_food_versions_select_authenticated" on public.community_food_versions;
create policy "community_food_versions_select_authenticated"
  on public.community_food_versions
  for select
  to authenticated
  using (true);

drop policy if exists "community_food_versions_insert_own" on public.community_food_versions;
create policy "community_food_versions_insert_own"
  on public.community_food_versions
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.community_foods cf
      where cf.id = community_id
        and cf.owner_id = auth.uid()
    )
  );
