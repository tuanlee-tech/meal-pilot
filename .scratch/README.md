# Danh Mục Spec & Ticket Phase 1

Quy ước quản lý issue cục bộ xem tại [docs/agents/issue-tracker.md](../docs/agents/issue-tracker.md).
Các quyết định thiết kế đã chốt của đợt này lưu tại [phase-1-design/design-tree.md](phase-1-design/design-tree.md).

> **Nguyên tắc thực thi**: Mỗi ticket triển khai trong **1 phiên chat mới sạch bối cảnh** bằng skill `/implement`, chọn model theo cột `Model` (tra tên model tại [docs/agents/model-routing.md](../docs/agents/model-routing.md)).

## Đặc tả (Specs)

- [Tối ưu hiệu năng trên điện thoại (P0)](mobile-performance/spec.md)
- [Sao lưu & Khôi phục JSON](backup-restore/spec.md)
- [Món của tôi (Custom Foods)](custom-foods/spec.md)
- [Video hướng dẫn nấu ăn](cooking-video/spec.md)
- [Lưu trữ bền vững trên IndexedDB](indexeddb-storage/spec.md)

## Thứ tự thực hiện đề xuất (Frontier)

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 0a *(ưu tiên số 1, song song được)* | [mobile-performance/01 — Tối ưu ảnh món ăn WebP & cache PWA](mobile-performance/issues/01-toi-uu-anh-mon-an-va-cache-pwa.md) | None | `resolved` | — |
| 0a *(ưu tiên số 1, song song được)* | [mobile-performance/02 — Thu gọn bundle Framework7, gỡ font & tách chunk](mobile-performance/issues/02-thu-gon-bundle-khoi-dong-va-tach-chunk-trang-con.md) | None | `resolved` | — |
| 0b *(ưu tiên số 1)* | [mobile-performance/03 — Cô lập render tab, GPU & tối ưu INP/cuộn](mobile-performance/issues/03-co-lap-render-tab-va-toi-uu-inp-cuon-trang.md) | `mobile-performance/02` (resolved) | `resolved` | — |
| 1 *(song song được)* | [backup-restore/01 — Xuất Bản sao lưu JSON](backup-restore/issues/01-xuat-ban-sao-luu.md) | None | `resolved` | — |
| 1 *(song song được)* | [cooking-video/01 — Xem Video hướng dẫn](cooking-video/issues/01-xem-video-huong-dan.md) | None | `resolved` | — |
| 2 | [backup-restore/02 — Khôi phục từ Bản sao lưu JSON](backup-restore/issues/02-khoi-phuc-tu-ban-sao-luu.md) | `backup-restore/01` | `ready-for-agent` | Vừa |
| 3 | [custom-foods/01 — Thêm Món của tôi và đưa vào Thực đơn](custom-foods/issues/01-them-mon-cua-toi.md) | `backup-restore/02` | `ready-for-agent` | Mạnh |
| 4 *(song song được)* | [custom-foods/02 — Sửa và xóa Món của tôi](custom-foods/issues/02-sua-xoa-mon-cua-toi.md) | `custom-foods/01` | `ready-for-agent` | Vừa |
| 4 *(song song được)* | [custom-foods/03 — Nhập Nguyên liệu cho Món của tôi](custom-foods/issues/03-nguyen-lieu-mon-cua-toi.md) | `custom-foods/01` | `ready-for-agent` | Mạnh |
| 4 *(song song được)* | [cooking-video/02 — Gắn Video hướng dẫn cho Món của tôi](cooking-video/issues/02-gan-video-cho-mon-cua-toi.md) | `cooking-video/01`, `custom-foods/01` | `ready-for-agent` | Vừa |
| 5 | [indexeddb-storage/01 — Lưu trữ IndexedDB qua idb-keyval](indexeddb-storage/issues/01-luu-tru-indexeddb.md) | `backup-restore/02`, `custom-foods/01` | `ready-for-agent` | Mạnh |
