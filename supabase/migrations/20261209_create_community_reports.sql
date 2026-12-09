-- MealPilot — Community Sharing Migration (Ticket 06: Báo cáo nội dung và tự ẩn sau 3 báo cáo)
-- Hướng dẫn chạy nhanh trên Supabase Dashboard:
-- 1. Mở Supabase Project -> chọn "SQL Editor" ở thanh bên trái -> bấm "New query".
-- 2. Dán toàn bộ nội dung file này vào trình soạn thảo và bấm "Run" (Cmd/Ctrl + Enter).
-- 3. Kiểm tra bảng `public.community_reports` và trigger `trg_community_reports_auto_hide` đã được tạo.
--
-- Thao tác kiểm duyệt thủ công của quản trị viên trên Supabase Dashboard (SQL Editor):
-- - Xác nhận vi phạm (chuyển sang "Tác giả đã gỡ" đối với người đã thêm):
--     update public.community_foods set status = 'removed' where id = '<uuid>';
--     update public.community_ingredients set status = 'removed' where id = '<uuid>';
-- - Khôi phục nếu báo cáo nhầm (hiển thị lại trên Cộng đồng và xóa báo cáo cũ để tránh tự ẩn lại ngay):
--     delete from public.community_reports where target_type = 'food' and target_id = '<uuid>';
--     update public.community_foods set status = 'active' where id = '<uuid>';
--     delete from public.community_reports where target_type = 'ingredient' and target_id = '<uuid>';
--     update public.community_ingredients set status = 'active' where id = '<uuid>';

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('food', 'ingredient')),
  target_id uuid not null,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text check (reason is null or char_length(btrim(reason)) <= 200),
  created_at timestamptz not null default timezone('utc', now()),
  constraint community_reports_target_reporter_unique unique (target_type, target_id, reporter_id)
);

comment on table public.community_reports is
  'Báo cáo vi phạm cho Món cộng đồng và Nguyên liệu cộng đồng; mỗi tài khoản tối đa 1 lần cho mỗi mục.';

create index if not exists idx_community_reports_target
  on public.community_reports (target_type, target_id);

create index if not exists idx_community_reports_reporter
  on public.community_reports (reporter_id, target_type);

create or replace function public.handle_community_report_auto_hide()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report_count integer;
begin
  select count(distinct reporter_id)
    into v_report_count
    from public.community_reports
   where target_type = new.target_type
     and target_id = new.target_id;

  if v_report_count >= 3 then
    if new.target_type = 'food' then
      update public.community_foods
         set status = 'hidden',
             updated_at = timezone('utc', now())
       where id = new.target_id
         and status = 'active';
    elsif new.target_type = 'ingredient' then
      update public.community_ingredients
         set status = 'hidden',
             updated_at = timezone('utc', now())
       where id = new.target_id
         and status = 'active';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_community_reports_auto_hide on public.community_reports;
create trigger trg_community_reports_auto_hide
  after insert on public.community_reports
  for each row
  execute function public.handle_community_report_auto_hide();

-- Row-Level Security (RLS)
alter table public.community_reports enable row level security;

-- Người dùng đã xác thực chỉ đọc được danh sách báo cáo của chính mình
drop policy if exists "community_reports_select_own" on public.community_reports;
create policy "community_reports_select_own"
  on public.community_reports
  for select
  to authenticated
  using (auth.uid() = reporter_id);

-- Người dùng đã xác thực chỉ gửi báo cáo cho mục của người khác (không tự báo cáo mục của chính mình)
drop policy if exists "community_reports_insert_own" on public.community_reports;
create policy "community_reports_insert_own"
  on public.community_reports
  for insert
  to authenticated
  with check (
    auth.uid() = reporter_id
    and (
      (
        target_type = 'food'
        and exists (
          select 1
          from public.community_foods cf
          where cf.id = target_id
            and cf.owner_id <> auth.uid()
        )
      )
      or (
        target_type = 'ingredient'
        and exists (
          select 1
          from public.community_ingredients ci
          where ci.id = target_id
            and ci.owner_id <> auth.uid()
        )
      )
    )
  );
