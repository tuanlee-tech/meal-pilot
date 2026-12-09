-- MealPilot — Community Sharing Migration (Ticket 05: Nguyên liệu cộng đồng)
-- Hướng dẫn chạy nhanh trên Supabase Dashboard:
-- 1. Mở Supabase Project -> chọn "SQL Editor" ở thanh bên trái -> bấm "New query".
-- 2. Dán toàn bộ nội dung file này vào trình soạn thảo và bấm "Run" (Cmd/Ctrl + Enter).
-- 3. Kiểm tra các bảng `public.community_ingredients`, `public.community_ingredient_versions`
--    đã được tạo và bật Row-Level Security (RLS) đầy đủ.
-- Lưu ý: Bucket công khai `community-images` đã được tạo từ migration Ticket 04 và dùng chung cho ảnh nguyên liệu cộng đồng.

create table if not exists public.community_ingredients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.public_profiles(user_id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'archived', 'hidden', 'removed')),
  latest_version integer not null default 1 check (latest_version >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.community_ingredients is
  'Mục lục Nguyên liệu cộng đồng với trạng thái vòng đời (active, archived, hidden, removed) và số phiên bản mới nhất.';

create index if not exists idx_community_ingredients_status_updated_at
  on public.community_ingredients (status, updated_at desc);

create index if not exists idx_community_ingredients_owner_id
  on public.community_ingredients (owner_id);

create table if not exists public.community_ingredient_versions (
  community_id uuid not null references public.community_ingredients(id) on delete cascade,
  version integer not null check (version >= 1),
  payload jsonb not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (community_id, version)
);

comment on table public.community_ingredient_versions is
  'Lịch sử phiên bản chỉ ghi thêm (append-only) cho từng Nguyên liệu cộng đồng.';

create or replace function public.handle_community_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_community_ingredients_updated_at on public.community_ingredients;
create trigger trg_community_ingredients_updated_at
  before update on public.community_ingredients
  for each row
  execute function public.handle_community_updated_at();

-- Row-Level Security (RLS)
alter table public.community_ingredients enable row level security;
alter table public.community_ingredient_versions enable row level security;

-- community_ingredients: người dùng đã xác thực được đọc (duyệt lọc status = 'active', tra cứu theo ID đọc được mọi trạng thái);
-- chỉ chủ sở hữu được tạo/cập nhật (active/archived), không cho xóa cứng (soft-archive).
drop policy if exists "community_ingredients_select_authenticated" on public.community_ingredients;
create policy "community_ingredients_select_authenticated"
  on public.community_ingredients
  for select
  to authenticated
  using (true);

drop policy if exists "community_ingredients_insert_own" on public.community_ingredients;
create policy "community_ingredients_insert_own"
  on public.community_ingredients
  for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and status in ('active', 'archived')
  );

drop policy if exists "community_ingredients_update_own" on public.community_ingredients;
create policy "community_ingredients_update_own"
  on public.community_ingredients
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

-- community_ingredient_versions: append-only (chỉ đọc & thêm mới bởi chủ sở hữu nguyên liệu, không sửa/xóa)
drop policy if exists "community_ingredient_versions_select_authenticated" on public.community_ingredient_versions;
create policy "community_ingredient_versions_select_authenticated"
  on public.community_ingredient_versions
  for select
  to authenticated
  using (true);

drop policy if exists "community_ingredient_versions_insert_own" on public.community_ingredient_versions;
create policy "community_ingredient_versions_insert_own"
  on public.community_ingredient_versions
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.community_ingredients ci
      where ci.id = community_id
        and ci.owner_id = auth.uid()
    )
  );
