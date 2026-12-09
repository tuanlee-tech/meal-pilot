# Những tính năng cố ý không làm

Để giữ chi phí hạ tầng \$0/tháng trong hạn mức Cloudflare Free Tier, giữ dung lượng bundle nhẹ và đảm bảo trải nghiệm local-first ổn định trên iOS WebKit, dự án chủ động loại bỏ 7 tính năng sau (chi tiết bảng đối chiếu tại [docs/IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md)):

- **Rate-limit bằng Workers KV**: Tránh chạm trần 1.000 KV writes/ngày; thay bằng Cloudflare Rate Limiting Rules ở tầng CDN/WAF hoặc đếm cửa sổ thời gian trên D1.
- **Lưu ảnh món ăn Base64 vào KV**: Tránh phình KV và tốn write ops; thay bằng R2 Free Tier hoặc lưu URI ảnh local / thư viện sẵn có.
- **Mạng xã hội nội bộ (Feed, Comment, Like, Follow, xếp hạng)**: Tránh phát sinh hàng triệu D1 write units/ngày; thay bằng Web Share API để chia sẻ thực đơn ra ngoài. Kho **Món cộng đồng** và **Nguyên liệu cộng đồng** dùng chung (chỉ xem, tìm và thêm về kho, không có tương tác xã hội) được quy định riêng tại [ADR-0012](0012-community-catalog-version-pinned-references.md).
- **Workers AI nhận diện món ăn qua camera**: Tránh rate limit 50 req/phút và độ chính xác thấp với món Việt; thay bằng OCR local hoặc tìm kiếm thông minh theo từ khóa/danh mục.
- **Service Worker Background Sync nặng**: Tránh hao pin và bị iOS WebKit ngắt ngầm; thay bằng Explicit Sync / Pull-to-refresh khi người dùng mở app.
- **Thư viện QuaggaJS quét mã vạch**: Tránh tăng ~300KB bundle cho dữ liệu sản phẩm ít ỏi; thay bằng `BarcodeDetector` API native nếu trình duyệt hỗ trợ hoặc nhập thủ công.
- **Worker Cron Triggers nhắc giờ cho từng cá nhân**: Không scale được theo nhiều múi giờ/lịch cá nhân; thay bằng Web Notification API + Local Alarm Scheduler trên client.
