# Nguồn & Cách Cập Nhật Bộ Skill

- **Kho nguồn**: `https://github.com/mattpocock/skills`
- **Commit đã cài**: `72188b29f453b07d5759c56e303e1542cb1cea92`
- **Thư mục cài đặt**: `.agents/skills/` (27 skill từ `skills/engineering/` và `skills/productivity/`, giữ nguyên `ios-bento-pwa-architecture` có sẵn).

## Danh sách 27 skill đã cài

- **Engineering (20)**: `ask-matt`, `code-review`, `codebase-design`, `diagnosing-bugs`, `domain-modeling`, `grill-with-docs`, `implement`, `implement-spec`, `improve-codebase-architecture`, `pr`, `prototype`, `research`, `retro`, `setup-matt-pocock-skills`, `tdd`, `to-spec`, `to-tickets`, `triage`, `wayfinder`, `wizard`
- **Productivity (7)**: `grill-me`, `grilling`, `handoff`, `teach`, `to-questionnaire`, `wait-what`, `writing-for-agents`

## Skill mở rộng riêng (không thuộc upstream)

- `model-routing`: chấm hạng model Nhẹ/Vừa/Mạnh cho phiên chat và ticket. Bảng quy đổi tên model ở `docs/agents/model-routing.md`; ticket nhận dòng `Model tier:` thông qua quy ước trong `issue-tracker.md`, nên không cần sửa skill upstream nào. **Repo mới**: cài 27 skill upstream → copy thư mục `.agents/skills/model-routing/` sang → chạy `/setup-matt-pocock-skills` → gọi `/model-routing` để chạy phần setup (`SETUP.md`).
- `ios-bento-pwa-architecture`: blueprint UI của dự án.

Khi cập nhật upstream, chỉ ghi đè các thư mục có tên trong danh sách 27 skill ở trên; giữ nguyên hai skill mở rộng này.

## Cách cập nhật về sau

1. Clone lại repo `https://github.com/mattpocock/skills` vào thư mục tạm.
2. So sánh diff trước khi ghi đè vì các file trong `.agents/skills/` hoặc `docs/agents/` có thể đã được chỉnh tay cho dự án.
3. Copy đè các thư mục từ `skills/engineering/` và `skills/productivity/` vào `.agents/skills/`.
