-- MealPilot — Supabase Storage Bucket & RLS Policies for Community Food Images
-- Hướng dẫn chạy nhanh trên Supabase Dashboard:
-- 1. Mở Supabase Project -> chọn "SQL Editor" ở thanh bên trái -> bấm "New query".
-- 2. Dán toàn bộ nội dung file này vào trình soạn thảo và bấm "Run" (Cmd/Ctrl + Enter).
-- 3. Kiểm tra mục "Storage" -> xác nhận bucket công khai `community-images` đã được tạo (Public = true),
--    trong khi bucket `meal-images` vẫn giữ nguyên chế độ riêng tư (Public = false).
-- 4. Kiểm tra bảng `storage.objects` đã bật policy đọc công khai cho `community-images` và chỉ cho phép
--    chủ sở hữu (`(storage.foldername(name))[1] = auth.uid()::text`) ghi/cập nhật/xóa.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-images', 'community-images', true, 524288, array['image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "community_images_select_public" on storage.objects;
create policy "community_images_select_public"
  on storage.objects
  for select
  to public
  using (bucket_id = 'community-images');

drop policy if exists "community_images_insert_own" on storage.objects;
create policy "community_images_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'community-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "community_images_update_own" on storage.objects;
create policy "community_images_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'community-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'community-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "community_images_delete_own" on storage.objects;
create policy "community_images_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'community-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
