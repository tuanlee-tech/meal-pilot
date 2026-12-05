# 03: Cô lập render tab ẩn, đưa chuyển động lên GPU và tối ưu INP/cuộn 60fps

**What to build:** Khắc phục tình trạng khựng khi chạm, giật khi chuyển tab và tụt khung hình khi cuộn trên điện thoại bằng cách cô lập render các tab đang ẩn, bỏ chạy lại stagger animation khi đổi tab, chuyển hiệu ứng sang compositor GPU, áp dụng CSS containment cho danh sách dưới màn hình đầu và nhường luồng chính khi lưu trạng thái.

**Blocked by:** mobile-performance/issues/02-thu-gon-bundle-khoi-dong-va-tach-chunk-trang-con.md

**Status:** ready-for-agent

- [ ] Ngăn các tab không hoạt động tính toán lại dữ liệu dẫn xuất nặng và re-render toàn bộ cây giao diện khi người dùng thao tác ở tab đang mở.
- [ ] Loại bỏ việc chạy lại chuỗi animation stagger `hidden <-> visible` trên toàn bộ thẻ mỗi lần chuyển đổi qua lại giữa 4 tab chính.
- [ ] Chuyển các animation thanh tiến độ và ngăn thu/mở từ `width`/`height` sang thuộc tính compositor (`transform`, `opacity`) và tôn trọng đầy đủ tùy chọn `prefers-reduced-motion` của hệ thống.
- [ ] Áp dụng `content-visibility: auto` kèm `contain-intrinsic-size` (và fallback `@supports not (content-visibility: auto)` dùng `contain: layout style paint`) cho các khối danh sách dưới màn hình đầu tiên (tuyệt đối không đặt lên phần tử above-the-fold), đồng thời giảm áp lực vẽ lại từ các lớp `backdrop-filter` chồng chéo trên viewport di động.
- [ ] Tách thao tác tuần tự hóa JSON và ghi trạng thái đồng bộ khỏi luồng phản hồi chạm trực tiếp bằng cơ chế nhường luồng chính (`scheduler.yield()` kèm fallback `setTimeout`) để cải thiện độ phản hồi INP.
- [ ] Chỉ kích hoạt quy trình `memory-leak-debugging` (so sánh heap snapshot trước và sau 10 chu kỳ chuyển tab + đóng/mở Sheet) nếu kiểm tra sau tối ưu phát hiện bộ nhớ tăng không thu hồi về mức nền.
- [ ] Viết test trước (red → green) cho cơ chế lập lịch ghi không chặn luồng và hành vi cô lập cập nhật giữa các tab, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string; giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
