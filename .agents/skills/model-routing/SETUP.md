# Setup model routing cho một repo

Chạy sau `/setup-matt-pocock-skills`. Mỗi bước kiểm tra trước, đã có thì bỏ qua, nên chạy lại bao nhiêu lần cũng an toàn.

1. **Điều kiện**: `docs/agents/issue-tracker.md` tồn tại. Thiếu thì dừng và báo người dùng chạy `/setup-matt-pocock-skills` trước.
2. **Bảng quy đổi**: tạo `docs/agents/model-routing.md` từ mẫu cuối file này, rồi hỏi người dùng xác nhận tên model đúng như trong ô chọn model của họ.
3. **Quy ước ticket**: thêm dòng sau vào cuối danh sách `## Conventions` của `docs/agents/issue-tracker.md` (không có mục đó thì tạo mục `## Conventions` ở cuối file):

       - Every implementation ticket carries a `**Model tier:**` line right below its `Status`, scored with the `model-routing` skill (`.agents/skills/model-routing/SKILL.md`)

   Nếu repo có bảng chỉ mục ticket, nối thêm vào cuối dòng: `; keep the Model column of <đường dẫn bảng> in sync`.
4. **Con trỏ**: thêm vào cuối khối `## Agent skills` của file hướng dẫn agent mà setup đã ghi (`AGENTS.md` hoặc `CLAUDE.md`):

       ### Model routing

       Mỗi ticket có dòng `Model tier:` (Nhẹ/Vừa/Mạnh), chấm theo skill riêng `model-routing`. Bảng quy đổi hạng → tên model: `docs/agents/model-routing.md`.

5. **Ticket đang mở**: chấm hạng theo mục `## Chấm hạng ticket` trong `SKILL.md`.

Xong khi: `docs/agents/model-routing.md` tồn tại, tìm thấy `Model tier` trong cả `docs/agents/issue-tracker.md` lẫn file hướng dẫn agent, và mọi ticket đang mở có dòng `Model tier:`.

## Mẫu `docs/agents/model-routing.md`

    # Model routing: bảng quy đổi

    Quy tắc chấm hạng nằm trong skill `.agents/skills/model-routing/SKILL.md`. File này chỉ giữ bảng quy đổi **hạng → tên model** đang có trong ô chọn model. Khi ô chọn model đổi tên hoặc có model mới, chỉ sửa bảng này.

    | Hạng | Model chính | Họ | Model thay thế (họ còn lại) |
    | --- | --- | --- | --- |
    | Nhẹ | Gemini 4 Hydrogen (Low) | Gemini | — |
    | Vừa | Gemini 4 Carbon (Medium) | Gemini | Claude (mức Medium) |
    | Mạnh | Claude Opus 5.5 (High) | Claude | Gemini 4 Carbon (mức cao nhất có sẵn) |

    Soát chéo cho `/code-review`: nếu code viết bằng họ Gemini thì review bằng Claude Opus 5.5 (High), và ngược lại.
