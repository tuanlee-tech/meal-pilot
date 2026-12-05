# Model routing: bảng quy đổi

Quy tắc chấm hạng nằm trong skill `.agents/skills/model-routing/SKILL.md`. File này chỉ giữ bảng quy đổi **hạng → tên model** đang có trong ô chọn model của Antigravity. Khi ô chọn model đổi tên hoặc có model mới, chỉ sửa bảng này.

| Hạng | Model chính | Họ | Model thay thế (họ còn lại) |
| --- | --- | --- | --- |
| Nhẹ | Gemini 4 Hydrogen (Low) | Gemini | — |
| Vừa | Gemini 4 Carbon (Medium) | Gemini | Claude (mức Medium) |
| Mạnh | Claude Opus 5.5 (High) | Claude | Gemini 4 Carbon (mức cao nhất có sẵn) |

Soát chéo cho `/code-review`: nếu code viết bằng họ Gemini thì review bằng Claude Opus 5.5 (High), và ngược lại.
