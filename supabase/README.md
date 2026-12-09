# Hướng Dẫn Thiết Lập Supabase Cho MealPilot

MealPilot sử dụng Supabase Free Tier (`$0`) cho xác thực **Google / Email** và đồng bộ trạng thái người dùng theo mô hình **offline-first** (IndexedDB cục bộ + đồng bộ đám mây).

## 1. Chạy SQL Migration trên Supabase SQL Editor

1. Đăng nhập [Supabase Dashboard](https://supabase.com/dashboard) và mở project của bạn.
2. Vào **SQL Editor** -> **New query**.
3. Mở file [`supabase/migrations/20261207_create_user_app_states.sql`](migrations/20261207_create_user_app_states.sql), sao chép toàn bộ nội dung và bấm **Run**.
4. Mở tiếp file [`supabase/migrations/20261207_create_meal_images_bucket.sql`](migrations/20261207_create_meal_images_bucket.sql), sao chép toàn bộ nội dung và bấm **Run** để tạo bucket riêng tư `meal-images` cho **Ảnh món ăn tùy chỉnh**.
5. Vào **Table Editor** -> xác nhận bảng `public.user_app_states` hiển thị nhãn **RLS enabled**, và vào **Storage** -> xác nhận bucket `meal-images` ở trạng thái **Private**.

## 2. Bật Google & Email Auth

1. Vào **Authentication** -> **Providers**:
   - Bật **Email** (cho phép đăng nhập bằng Email + mật khẩu).
   - Bật **Google** (nhập Client ID & Client Secret từ Google Cloud Console, thêm Redirect URL của app).
2. Vào **Authentication** -> **URL Configuration**:
   - Đặt **Site URL** (ví dụ `http://localhost:5173` khi dev hoặc domain production).
   - Thêm các **Redirect URLs** tương ứng (ví dụ `http://localhost:5173/**` và domain production) để liên kết xác nhận email (`emailRedirectTo`) đưa người dùng quay về đúng ứng dụng.
3. Lưu ý về gửi email xác nhận:
   - SMTP mặc định của Supabase Free Tier giới hạn **2 email/giờ**. Khi test đăng ký nhiều lần liên tiếp, nên cấu hình **Custom SMTP** hoặc tắt tạm **Confirm email** trong **Authentication** -> **Providers** -> **Email** ở môi trường dev.

## 3. Cấu hình biến môi trường

Sao chép `.env.example` thành `.env` và điền:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
```

> Nếu để trống 2 biến này, MealPilot vẫn chạy bình thường ở **Chế độ Khách (offline-first)** trên IndexedDB.

## 4. Kiểm tra cô lập dữ liệu (RLS)

Bảng `public.user_app_states` áp dụng 4 policy (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) cho vai trò `authenticated` với điều kiện `auth.uid() = user_id`. Người dùng A không thể đọc, ghi hoặc xóa snapshot của người dùng B.

Bucket `meal-images` trên **Supabase Storage** là bucket riêng tư (`public = false`) áp dụng 4 policy trên `storage.objects` cho vai trò `authenticated` với điều kiện `(storage.foldername(name))[1] = auth.uid()::text`, cô lập đường dẫn `<user_id>/<foodId>.webp` theo từng **Tài khoản người dùng**.

## 5. Tùy chỉnh mẫu Email (HTML Templates)

1. Mở **Supabase Dashboard** -> **Authentication** -> **Notifications** -> **Emails**.
2. Cập nhật **Reset Password**:
   - **Subject**: `Đặt lại mật khẩu MealPilot`
   - **Body**: dán nội dung từ [`supabase/templates/reset-password.html`](templates/reset-password.html).
3. Cập nhật **Confirm Signup**:
   - **Subject**: `Xác nhận đăng ký MealPilot`
   - **Body**: dán nội dung từ [`supabase/templates/confirm-signup.html`](templates/confirm-signup.html).
