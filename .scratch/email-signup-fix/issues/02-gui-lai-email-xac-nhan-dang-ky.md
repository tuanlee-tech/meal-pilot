# 02: Gửi lại email xác nhận đăng ký và điều hướng sau xác nhận

**What to build:** Bổ sung thao tác gửi lại email xác nhận đăng ký từ cửa sổ **Tài khoản người dùng** khi người dùng vừa đăng ký xong hoặc khi đăng nhập báo chưa xác nhận email, kèm bộ đếm chờ 60 giây để tránh gửi lặp quá nhanh và nút chuyển nhanh sang tab Đăng nhập sau khi đã xác nhận.

**Blocked by:** email-signup-fix/01

**Status:** resolved

**Model tier:** Vừa — một vertical slice bổ sung thao tác gửi lại email xác nhận đi qua adapter, store và giao diện cửa sổ tài khoản.

- [x] Hỗ trợ thao tác gửi lại email xác nhận cho địa chỉ email vừa đăng ký hoặc khi đăng nhập báo chưa xác nhận email, kèm địa chỉ quay về đúng ứng dụng.
- [x] Hiển thị nút "Gửi lại email xác nhận" kèm bộ đếm chờ 60 giây để tránh thao tác lặp quá nhanh, kèm hướng dẫn kiểm tra hộp thư và nút chuyển nhanh sang tab Đăng nhập khi đã xác nhận.
- [x] Giữ nguyên cấu trúc không phụ thuộc DOM/Framework7 ở tầng core, store và hook để tương thích Expo.
- [x] Test đơn vị, tích hợp và kiểm tra giao diện mobile `390px` xanh 100%.

## Comments

- Hoàn thành `resendSignupConfirmation` ở adapter, `runResendSignupConfirmation` ở store runtime, bộ đếm 60s trong `useAuthSheet` và UI trong `AuthSheetModal` + `supabase/README.md`.
