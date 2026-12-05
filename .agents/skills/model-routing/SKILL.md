---
name: model-routing
description: Chọn hạng model (Nhẹ/Vừa/Mạnh) cho một phiên chat hoặc ticket. Use when the user asks which model to open a new chat with, when writing or triaging tickets (fill the `Model tier:` line), when an `/implement` run goes red twice and needs escalation, or right after `/setup-matt-pocock-skills` to wire model tiers into a repo.
---

# Model routing

Skill mở rộng riêng cho bộ skill mattpocock; không sửa skill upstream nào. **Hạng** là nguồn chuẩn ở mọi nơi; tên model cụ thể chỉ nằm trong bảng quy đổi tại `docs/agents/model-routing.md`. Khi gợi ý cho người dùng, luôn trả về cả hạng lẫn tên model tra từ bảng đó.

Repo chưa có `docs/agents/model-routing.md`, hoặc `docs/agents/issue-tracker.md` chưa có quy ước `Model tier:`: làm theo [SETUP.md](SETUP.md) trước.

## Ba hạng

- **Nhẹ**: thao tác cơ học: git, cập nhật `Status:`, sửa chính tả hoặc tài liệu nhỏ, `/handoff`.
- **Vừa**: một vertical slice có đầu vào/đầu ra đã chốt trong spec, chạm tối đa 2 tầng, có test mẫu để bám theo. Hạng mặc định của `/implement`.
- **Mạnh**: suy luận nhiều nhánh hoặc rủi ro cao: thiết kế, bug khó, hoặc ticket có tín hiệu Mạnh bên dưới.

## Chấm hạng ticket

Bắt đầu từ **Vừa**. Nâng lên **Mạnh** khi ticket có bất kỳ tín hiệu nào:

- đổi schema, định dạng lưu trữ hoặc cần migration dữ liệu
- đổi đồng bộ ↔ bất đồng bộ, hoặc chạm vòng đời khởi động app
- chạm cấu hình bundler, Service Worker, hoặc vòng đời framework UI
- xuyên từ 3 tầng trở lên (ví dụ schema → store → UI)
- tiêu chí nghiệm thu có số đo hiệu năng (INP, kích thước bundle, fps)

Hạ xuống **Nhẹ** khi ticket chỉ đổi tài liệu hoặc cấu hình, không có logic.

Ghi ngay dưới dòng `**Status:**` của ticket:

    **Model tier:** <Nhẹ|Vừa|Mạnh> — <1 câu nêu tín hiệu quyết định>

Xong khi: mọi ticket đang mở đều có dòng `Model tier:`, và nếu repo có bảng chỉ mục ticket (ví dụ bảng Frontier trong `.scratch/README.md`) thì cột `Model` khớp từng ticket.

## Theo loại phiên

| Phiên | Hạng |
| --- | --- |
| Thiết kế, `/grilling`, `/grill-with-docs`, `/to-spec`, `/diagnosing-bugs`, `/improve-codebase-architecture` | Mạnh |
| `/to-tickets`, `/triage`, `/tdd`, `/prototype` | Vừa |
| `/implement` | theo `Model tier:` của ticket |
| `/code-review` | Mạnh, **soát chéo** |
| Commit, push, cập nhật trạng thái, `/handoff` | Nhẹ |

**Soát chéo**: `/code-review` chạy bằng model thuộc **họ** khác với model đã viết code (cột `Họ` trong bảng quy đổi), để hai họ bắt lỗi mù của nhau.

## Một model cho cả phiên

Prompt cache gắn với từng model: đổi model giữa chat thì model mới phải đọc lại toàn bộ ngữ cảnh với giá đầy đủ, và còn kế thừa lựa chọn đọc file của model trước. Vì vậy chọn hạng **trước** khi mở chat và giữ nguyên tới hết phiên. Cần thăm dò codebase rộng thì giao cho một subagent model Nhẹ trả về báo cáo ngắn, rồi tự kiểm lại các điểm then chốt; chuyển hạng giữa hai phiên thì dùng `/handoff`.

## Nâng hạng

Khi `npm run verify` (hoặc lệnh kiểm tra tổng của repo) đỏ 2 lần liên tiếp với cùng một lỗi gốc: chạy `/handoff`, mở chat mới ở hạng kế tiếp và đưa đường dẫn handoff vào. Nếu đã ở Mạnh, đổi sang họ model còn lại. Ghi lại lần nâng hạng vào `## Comments` của ticket để lần chấm hạng sau chính xác hơn.
