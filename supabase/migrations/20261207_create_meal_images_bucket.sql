-- MealPilot — Supabase Storage Bucket & RLS Policies for Custom Meal Images
-- Hướng dẫn chạy nhanh trên Supabase Dashboard:
-- 1. Mở Supabase Project -> chọn "SQL Editor" ở thanh bên trái -> bấm "New query".
-- 2. Dán toàn bộ nội dung file này vào trình soạn thảo và bấm "Run" (Cmd/Ctrl + Enter).
-- 3. Kiểm tra mục "Storage" -> xác nhận bucket riêng tư `meal-images` đã được tạo (Public = false)
--    và bảng `storage.objects` đã bật 4 policy theo `(storage.foldername(name))[1] = auth.uid()::text`.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-images', 'meal-images', false, 524288, array['image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "meal_images_select_own" on storage.objects;
create policy "meal_images_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'meal-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "meal_images_insert_own" on storage.objects;
create policy "meal_images_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'meal-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "meal_images_update_own" on storage.objects;
create policy "meal_images_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'meal-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'meal-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "meal_images_delete_own" on storage.objects;
create policy "meal_images_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'meal-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
