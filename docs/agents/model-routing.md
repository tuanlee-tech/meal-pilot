# Model routing: bảng quy đổi

Quy tắc chấm hạng nằm trong skill `.agents/skills/model-routing/SKILL.md`. File này chỉ giữ bảng quy đổi **hạng → tên model** đang có trong ô chọn model của Antigravity. Khi ô chọn model đổi tên hoặc có model mới, chỉ sửa bảng này.

| Hạng | Model chính | Họ | Model thay thế (họ còn lại) |
| --- | --- | --- | --- |
| Nhẹ | Gemini 4 Hydrogen (Low) | Gemini | — |
| Vừa | Gemini 4 Carbon (Medium) | Gemini | Claude (mức Medium) |
| Mạnh | Gemini 4 Carbon (High) | Gemini | Claude (mức Medium) / Claude Opus 5.5 (High, khi còn quota) |
| Orchestrator | Neon (Planner) + Hydrogen (Executor) | Google | — |

Soát chéo cho `/code-review`: nếu code viết bằng họ Gemini thì review bằng Claude (mức Medium để tiết kiệm quota, hoặc Opus 5.5 khi soát sâu), và ngược lại.

## Swarm role → model tier

| Vai trò swarm | Hạng model gợi ý | Ghi chú |
| --- | --- | --- |
| coordinator | Orchestrator | Neon plan + Hydrogen exec, không đổi giữa lượt |
| researcher | Vừa | Carbon Medium: tìm, đọc, tổng hợp nhanh |
| coder | Vừa (Gemini 4 Neon) | Gemini 4 Neon: viết code song song tiết kiệm quota 5h tối đa, tránh dùng Opus/Carbon khi task scoped |
| reviewer | Vừa/Mạnh (họ khác coder) | Cross-family review: ưu tiên Claude (mức Medium) để tiết kiệm quota (fallback Gemini 4 Neon) |
| verifier | Nhẹ | Hydrogen Low: chạy test, lint, type-check lặp |
| specialist | Vừa/Mạnh | Theo độ khó domain (security, perf, a11y...) |
| scribe | Nhẹ | Hydrogen Low: ghi log, cập nhật ADR, changelog |
