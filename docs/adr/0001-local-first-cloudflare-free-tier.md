# Local-first, backend Cloudflare Free Tier

100% dữ liệu người dùng được lưu trữ tại client (hiện dùng `localStorage` qua `src/storage/app-storage.ts`, dự kiến nâng cấp lên IndexedDB), còn PWA deploy lên Cloudflare thông qua `wrangler.toml` (assets `./dist`). Khi bổ sung đồng bộ đám mây, backend chỉ dùng Cloudflare Workers + D1 để lưu delta đồng bộ và R2 cho bản nén JSON backup, đảm bảo chi phí vận hành \$0/tháng cho ~5.000 DAU và ứng dụng vẫn chạy đầy đủ khi offline. Chi tiết xem [docs/IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md).

## Considered Options

- **Workers KV cho rate-limit hoặc lưu ảnh Base64**: Bị loại vì gói Free giới hạn 1.000 writes/ngày, sẽ cạn quota nhanh chóng nếu ghi theo request hoặc lưu blob ảnh.

## Consequences

- Cơ chế đồng bộ Google Sheet (Apps Script) hiện tại chỉ là giải pháp tạm thời và sẽ được thay bằng API Delta Sync 2 chiều dựa trên `last_synced_at`.
