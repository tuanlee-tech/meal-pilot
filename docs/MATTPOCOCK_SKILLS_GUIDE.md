# Hướng Dẫn Sử Dụng Bộ 27 Matt Pocock Skills (Standard Engineering Playbook)

Tài liệu này là quy chuẩn kỹ thuật và quy trình vận hành toàn diện cho bộ **27 skills chính thức** từ [`mattpocock/skills`](https://github.com/mattpocock/skills) (commit `9169c92`, gồm **20 Engineering skills** và **7 Productivity skills**) áp dụng trên Antigravity và các trợ lý AI Agent trong dự án. Hướng dẫn thiết lập tư duy kỹ thuật thực chiến, tối ưu hoá quản lý bối cảnh (*context hygiene* & *phase boundaries*), đồng bộ trạng thái làm việc xuyên máy qua Git, và xây dựng phần mềm có độ tin cậy cao dựa trên các nguyên lý kiến trúc cốt lõi (*Deep Modules*, *Clean Seams*, *Tracer Bullets*).

> [!NOTE]
> **Bảng đối chiếu thay đổi so với phiên bản 19 skills cũ (đã loại bỏ bản trùng lặp ở cả Global `~/.agents/skills/` và Workspace `.agents/skills/`):**
> - `/to-prd` $\rightarrow$ đổi thành **`/to-spec`**
> - `/to-issues` $\rightarrow$ đổi thành **`/to-tickets`**
> - `/writing-great-skills` $\rightarrow$ đổi thành **`writing-for-agents`** (chuyển sang Model-Invoked)
> - `/resolving-merge-conflicts` $\rightarrow$ **đã loại bỏ (retired)** khỏi upstream
> - `CONTEXT.md` / `CONTEXT-MAP.md` $\rightarrow$ đổi thành **`GLOSSARY.md`** / **`GLOSSARY-MAP.md`**
> - Nhãn tiền tố `status:*` $\rightarrow$ chuẩn hoá thành **5 vai trò triage không tiền tố**: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`
> - Lưu trữ local `.scratch/tickets/` $\rightarrow$ chuẩn hoá thành **`.scratch/<feature-slug>/spec.md`** và **`.scratch/<feature-slug>/issues/<NN>-<slug>.md`** (riêng `/wayfinder` thêm `.scratch/<effort>/map.md`)
> - `/handoff` $\rightarrow$ lưu file bàn giao có đóng dấu ngày giờ tại thư mục tạm của hệ điều hành (`$TMPDIR` hoặc `/tmp` trên Linux/macOS, `%TEMP%` trên Windows) để chuyển harness/thư mục/fork việc phụ; đồng bộ liên máy thực hiện qua các file nguồn chuẩn trên Git.
> - **9 skills mới bổ sung**: `wayfinder`, `implement-spec`, `code-review`, `pr`, `retro`, `research`, `wizard`, `to-questionnaire`, `wait-what`.
> - Quy ước riêng của repo xem tại [AGENTS.md](../AGENTS.md) (mục **Agent skills**) và thư mục [docs/agents/](agents/).

---

## 1. Giới Thiệu Tổng Quan & Động Lực

Bộ 27 skills của Matt Pocock tạo thành một **hệ sinh thái quy trình khép kín nhưng linh hoạt (Composable Engineering & Productivity Ecosystem)** cho toàn bộ vòng đời phát triển phần mềm:

- **Bảo tồn bối cảnh (Context Hygiene & Smart Zone)**: Giữ toàn bộ chuỗi tư duy thiết kế (`grill-with-docs` $\rightarrow$ `to-spec` $\rightarrow$ `to-tickets`) trong một cửa sổ ngữ cảnh liền mạch (trong ngưỡng *Smart Zone* ~150k tokens), sau đó tách rời giai đoạn thực thi (`implement` / `implement-spec`) trên từng cửa sổ ngữ cảnh mới, sạch sẽ.
- **Phân rã công việc theo đồ thị phụ thuộc (Task Graph & Tracer Bullets)**: Chia nhỏ đặc tả thành các ticket lát cắt dọc (*Vertical Slices / Tracer Bullets*) kèm cạnh phụ thuộc tường minh (`Blocked by`), cho phép làm tuần tự từng ticket hoặc chạy song song cả *frontier* bằng subagent (`/implement-spec`).
- **Lập trình hướng kiểm thử & Review 2 trục (TDD + Two-Axis Code Review)**: Mọi thay đổi đi qua chu trình Red-Green-Refactor (`tdd`) tại các điểm nối (*seam*) đã thống nhất, và được kiểm định độc lập trên hai trục **Standards** (quy chuẩn code + Fowler code smells) và **Spec** (độ khớp đặc tả) qua `code-review`.
- **Vòng lặp tự cải tiến môi trường Agent (`/retro`)**: Sau mỗi phiên build hoặc sửa bug khó, thay vì chỉ sửa code, `/retro` gia cố môi trường làm việc của Agent (chỉ dẫn điều hướng, kiểm tra tự động, coding standards, tooling).

---

## 2. Danh Mục Chi Tiết 27 Skills Chính Thức (+ Skill Mở Rộng Dự Án)

Bộ skills chuẩn gồm **16 lệnh do người dùng chủ động gọi (User-Invoked — `disable-model-invocation: true`)** và **11 skill nền / công cụ để Agent tự động kích hoạt khi khớp ngữ cảnh (Model-Invoked)**.

### A. Engineering — Nhóm Người Dùng Chủ Động Gọi (11 User-Invoked Skills)

1. **`/setup-matt-pocock-skills`**
   - **Tác dụng**: Thiết lập hạ tầng cho repo: chọn nơi lưu trữ issue tracker (Local Markdown `.scratch/`, GitHub, GitLab, hoặc custom), ánh xạ 5 nhãn triage (`docs/agents/triage-labels.md`), và cấu hình kiến trúc tài liệu miền (`GLOSSARY.md` + `docs/adr/` trong `docs/agents/domain.md` và `AGENTS.md`). Tự động phát hiện và gợi ý đổi tên file `CONTEXT.md` cũ sang `GLOSSARY.md`.
   - **Khi nào dùng**: Chạy 1 lần đầu tiên trên mỗi repository trước khi dùng các engineering skills khác.

2. **`/ask-matt`**
   - **Tác dụng**: Bộ định tuyến quy trình (flow router). Đọc trực tiếp `SKILL.md` liên quan để tư vấn chính xác luồng đi (*Main flow*, *On-ramps*, *Phase boundaries*, *Standalone*) phù hợp với tình huống hiện tại của người dùng.
   - **Khi nào dùng**: Bất cứ khi nào bạn phân vân chưa biết bước tiếp theo nên gọi skill nào hoặc nên `Continue`, `/clear`, `/handoff`, `Subagent` hay `/compact`.

3. **`/wayfinder`**
   - **Tác dụng**: Khai mở các dự án mới hoặc hạng mục khổng lồ còn mù mờ (vượt quá sức chứa của một phiên chat). Lập bản đồ chung (`.scratch/<effort>/map.md`) gồm các **decision tickets** (`research`, `prototype`, `grilling`, `task`) và giải quyết từng nút trên *frontier* để ra **quyết định** cho đến khi lộ trình rõ ràng, rồi bàn giao sang `/to-spec`.
   - **Khi nào dùng**: Chỉ dùng cho bài toán lớn, nhiều ẩn số chưa nhìn thấy đích đến; không dùng cho tính năng đã rõ phạm vi.

4. **`/grill-with-docs`**
   - **Tác dụng**: Phỏng vấn xoáy sâu theo cây quyết định (*design tree*) từng vòng (*frontier rounds*) **ngay trong thư mục dự án**. Kích hoạt đồng thời hai skill nền `grilling` và `domain-modeling` để liên tục chuẩn hoá thuật ngữ vào `GLOSSARY.md` và ghi nhận quyết định kiến trúc vào `docs/adr/`.
   - **Khi nào dùng**: Điểm khởi đầu mặc định trên luồng chính (*Main flow*) mỗi khi bắt đầu thiết kế tính năng mới trong repo.

5. **`/to-spec`** *(thay thế `/to-prd`)*
   - **Tác dụng**: Tổng hợp toàn bộ nội dung đã thống nhất trong cuộc hội thoại (từ `/grill-with-docs`, `/wayfinder`, `/research`, `/prototype`) thành bản đặc tả kỹ thuật (`spec.md`) và xuất bản lên issue tracker của dự án (`.scratch/<feature-slug>/spec.md`) mà không hỏi phỏng vấn lại.
   - **Khi nào dùng**: Ngay sau khi chốt thiết kế cho một hạng mục cần chia nhiều phiên làm việc.

6. **`/to-tickets`** *(thay thế `/to-issues`)*
   - **Tác dụng**: Bẻ một `spec.md`, kế hoạch hoặc cuộc hội thoại thành tập các ticket lát cắt dọc (*tracer-bullet vertical slices*), mỗi ticket là một file riêng tại `.scratch/<feature-slug>/issues/<NN>-<slug>.md` và khai báo rõ các cạnh chặn (`Blocked by`).
   - **Khi nào dùng**: Ngay sau `/to-spec` trong cùng một cửa sổ ngữ cảnh thiết kế.

7. **`/implement`**
   - **Tác dụng**: Thực thi trọn vẹn một ticket (hoặc một thay đổi nhỏ ngay trong phiên): xác nhận tiêu đề ticket từ tracker, lập trình từng lát cắt qua `tdd`, tự chạy `code-review` hai trục trước khi kết thúc và commit.
   - **Khi nào dùng**: Mở một phiên chat mới sạch ngữ cảnh cho từng ticket đơn lẻ, hoặc chạy trực tiếp sau `/grill-with-docs` nếu việc đủ nhỏ gọn trong 1 phiên.

8. **`/implement-spec`**
   - **Tác dụng**: Điều phối thực thi **toàn bộ một spec** trên một nhánh tích hợp (*integration branch*). Đọc tập tickets như một đồ thị tác vụ (*task graph*), uỷ thác toàn bộ việc code & debug cho các subagent có context mới chạy song song trên các ticket không bị chặn (*ready frontier*), cuối cùng chạy `code-review` tổng thể trên nhánh tích hợp.
   - **Khi nào dùng**: Khi đã có spec + tickets rõ ràng và muốn tự động hoá chạy song song toàn bộ đồ thị ticket thay vì tự mở lẻ từng phiên `/implement`.

9. **`/triage`**
   - **Tác dụng**: Đưa các bug report, yêu cầu tính năng thô hoặc PR bên ngoài đi qua máy trạng thái 5 vai trò (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`): phân loại, xác minh, phỏng vấn bổ sung nếu cần, và viết bản brief chuẩn `ready-for-agent`.
   - **Khi nào dùng**: Chỉ dùng cho các issue thô phát sinh từ bên ngoài (không dùng cho các ticket đã sinh ra từ `/to-tickets`).

10. **`/improve-codebase-architecture`**
    - **Tác dụng**: Quét codebase để tìm các cơ hội làm sâu module (*deepening opportunities* — gom các module nông/rối thành *Deep Modules*), xuất báo cáo HTML trực quan, rồi cùng người dùng chọn một phương án để phỏng vấn thiết kế sâu.
    - **Khi nào dùng**: Bảo trì kiến trúc định kỳ, xử lý nợ kỹ thuật hoặc khi `/diagnosing-bugs` chỉ ra hệ thống thiếu *seam* sạch để khoá lỗi.

11. **`/retro`**
    - **Tác dụng**: Nhìn lại phiên làm việc vừa qua (đặc biệt sau khi build bị chệch hướng hoặc vừa xử lý bug khó) để đề xuất nâng cấp **môi trường của Agent** theo thứ tự mức độ nghiêm trọng: con trỏ điều hướng, kiểm tra tự động (lint/test/script), coding standards cho `code-review`, file chỉ dẫn (`AGENTS.md`), và công cụ.
    - **Khi nào dùng**: Cuối phiên `/implement`, `/implement-spec` hoặc `/diagnosing-bugs` (trước khi `/clear`).

---

### B. Engineering — Nhóm Agent Tự Động Kích Hoạt / Gọi Linh Hoạt (9 Model-Invoked Skills)

12. **`tdd`**
    - **Tác dụng**: Chu trình kiểm thử Red-Green-Refactor nghiêm ngặt theo lát cắt dọc: viết 1 test hành vi thất bại qua giao diện công khai (*public interface*) $\rightarrow$ viết code tối thiểu để xanh $\rightarrow$ refactor sạch sẽ. Nghiêm cấm viết hàng loạt test trước rồi mới code hoặc test chi tiết cài đặt nội bộ.
    - **Khi nào kích hoạt**: Được `/implement` và `/implement-spec` tự động gọi, hoặc gọi trực tiếp khi muốn code test-first một hành vi cụ thể.

13. **`code-review`**
    - **Tác dụng**: Kiểm tra thay đổi kể từ một mốc cố định (commit, nhánh, merge-base) bằng 2 subagent chạy song song trên 2 trục tách biệt: **Standards** (đối chiếu quy chuẩn dự án + 12 mùi mã Fowler baseline) và **Spec** (đối chiếu yêu cầu gốc để tìm phần thiếu, sai lệch hoặc *scope creep*).
    - **Khi nào kích hoạt**: Tự động chạy ở cuối `/implement` và `/implement-spec`, hoặc khi yêu cầu review nhánh/PR/WIP.

14. **`pr`**
    - **Tác dụng**: Định hình nội dung mô tả Pull Request súc tích, giàu tín hiệu: hình ảnh/sơ đồ nhỏ nhất diễn tả thay đổi, bằng chứng trước/sau (before/after evidence), và đánh giá mức độ rủi ro khi merge (*one-way door* vs *two-way door* + bán kính ảnh hưởng).
    - **Khi nào kích hoạt**: Tự động được Agent sử dụng mỗi khi soạn nội dung PR.

15. **`diagnosing-bugs`**
    - **Tác dụng**: Kỷ luật chẩn đoán lỗi khó và suy giảm hiệu năng qua 6 pha: tự động che giấu thông tin nhạy cảm (`<REDACTED>`) $\rightarrow$ thiết lập vòng lặp phản hồi đỏ ổn định trên đúng lỗi đó (và `diff` kiểm chứng đột biến) $\rightarrow$ thu hẹp phạm vi $\rightarrow$ đặt giả thuyết $\rightarrow$ gắn đo đạc (*instrument*) $\rightarrow$ sửa lỗi kèm regression test và dọn dẹp.
    - **Khi nào kích hoạt**: Khi người dùng yêu cầu debug/chẩn đoán lỗi khó, lỗi chập chờn hoặc trôi hiệu năng.

16. **`prototype`**
    - **Tác dụng**: Dựng bản mẫu dùng để trả lời nhanh một câu hỏi thiết kế: một ứng dụng/file HTML độc lập kiểm chứng mô hình state & logic nghiệp vụ, hoặc nhiều biến thể giao diện (UI variations) bật/tắt trên cùng một route. Mã prototype có thể lưu làm tư liệu gốc trên nhánh `prototype/<name>`.
    - **Khi nào kích hoạt**: Khi câu hỏi về state hoặc UI không thể chốt chắc chắn chỉ bằng lời nói ở bước thiết kế.

17. **`research`**
    - **Tác dụng**: Uỷ thác công việc đọc hiểu và tra cứu tài liệu chuyên sâu cho một background agent dựa trên các nguồn sơ cấp độ tin cậy cao (*primary sources*), xuất kết quả thành file Markdown có trích dẫn rõ ràng trong repo để nạp tiếp vào `/grill-with-docs`.
    - **Khi nào kích hoạt**: Khi cần khảo sát API, thư viện, chuẩn kỹ thuật hoặc phân tích sâu tài liệu trước khi thiết kế.

18. **`wizard`**
    - **Tác dụng**: Sinh kịch bản bash tương tác từng bước (dựa trên `template.sh` có sẵn thanh tiến độ, mở URL tự động, nhập bí mật ẩn, ghi `.env` idempotent và `gh secret`) để dẫn dắt con người thực hiện các thao tác thủ công mà Agent không thể tự làm.
    - **Khi nào kích hoạt**: Khi cần cấu hình hạ tầng bên thứ ba, lấy API key/credentials trên dashboard lạ, cài đặt CI secrets hoặc chạy cutover/migration một lần.

19. **`domain-modeling`**
    - **Tác dụng**: Kỷ luật chủ động xây dựng mô hình miền nghiệp vụ: chất vấn thuật ngữ mơ hồ, thử thách bằng kịch bản biên, cập nhật từ điển thuật ngữ chuẩn (*Ubiquitous Language*) vào `GLOSSARY.md` (hoặc theo `GLOSSARY-MAP.md` với repo đa miền) và ghi nhận ADR vào `docs/adr/`.
    - **Khi nào kích hoạt**: Được `/grill-with-docs` và `/improve-codebase-architecture` gọi ngầm, hoặc tự kích hoạt khi bàn về thuật ngữ miền và ADR.

20. **`codebase-design`**
    - **Tác dụng**: Ngôn ngữ và nguyên lý thiết kế **Deep Modules**: ẩn nhiều hành vi phức tạp đằng sau giao diện nhỏ gọn, đặt tại điểm nối sạch (*clean seam*), dễ kiểm thử qua giao diện công khai, tối ưu độ đòn bẩy (*leverage*) và tính cục bộ (*locality*). Kèm tài liệu `DEEPENING.md` và `DESIGN-IT-TWICE.md`.
    - **Khi nào kích hoạt**: Được `tdd` và `/improve-codebase-architecture` sử dụng, hoặc khi thiết kế/cải tiến giao diện module.

---

### C. Productivity — Nhóm Người Dùng Chủ Động Gọi (5 User-Invoked Skills)

21. **`/grill-me`**
    - **Tác dụng**: Phiên phỏng vấn xoáy sâu theo cây quyết định giống `/grill-with-docs` nhưng **phi trạng thái (stateless)** — không ghi `GLOSSARY.md` hay ADR ra đĩa.
    - **Khi nào dùng**: Khi làm việc ngoài repository (phát thảo ý tưởng tự do, bài viết, kế hoạch kinh doanh). Nếu đang đứng trong repo code, luôn ưu tiên `/grill-with-docs`.

22. **`/handoff`**
    - **Tác dụng**: Cô đọng cuộc hội thoại hiện tại thành tài liệu bàn giao ngắn gọn có đóng dấu ngày giờ (ghi rõ trạng thái có thể đã thay đổi nên agent kế tiếp phải kiểm chứng lại nhánh/PR/issue), chỉ dùng con trỏ tới file/commit có sẵn thay vì chép lặp, kèm mục *suggested skills*, và lưu vào thư mục tạm OS (`$TMPDIR` / `/tmp` hoặc `%TEMP%`).
    - **Khi nào dùng**: Khi chuyển sang công cụ Agent khác (new harness), chuyển sang thư mục/repo khác (như tách ra chạy `/prototype`), gửi cho đồng nghiệp, hoặc rẽ nhánh xử lý một việc phụ phát sinh giữa chừng.

23. **`/to-questionnaire`**
    - **Tác dụng**: Đảo ngược của `/grill-me`: khi thông tin bị chặn nằm trong đầu một người khác (PM, khách hàng, chuyên gia miền), Agent phỏng vấn ngắn bạn về người nhận & mục tiêu, rồi xuất một bảng câu hỏi Markdown sắc gọn để gửi họ điền bất đồng bộ hoặc dùng trong cuộc họp.
    - **Khi nào dùng**: Khi gặp khoảng trống thông tin nghiệp vụ/yêu cầu cần hỏi stakeholder bên ngoài trước khi đưa vào `/grill-with-docs` hoặc `/to-spec`.

24. **`/wait-what`**
    - **Tác dụng**: Phanh gấp ngay giữa cuộc trò chuyện khi câu trả lời vừa rồi của Agent khó hiểu hoặc lệch nhịp. Agent sẽ diễn đạt lại từ đầu kèm bối cảnh còn thiếu, bằng ngôn ngữ kỹ thuật giản lược rõ ràng và bám sát từ vựng chuẩn trong `GLOSSARY.md`.
    - **Khi nào dùng**: Bất cứ lúc nào trong mọi skill khi bạn thấy thông điệp của Agent chưa rõ ràng.

25. **`/teach`**
    - **Tác dụng**: Biến thư mục hiện tại thành không gian học tập có lưu trạng thái qua nhiều buổi học (quản lý hồ sơ tiến bộ `LEARNING-RECORD-FORMAT.md`, nhiệm vụ thực hành `MISSION-FORMAT.md` và tài nguyên `RESOURCES-FORMAT.md`).
    - **Khi nào dùng**: Khi muốn học bài bản một công nghệ, mô hình hoặc kỹ năng mới qua nhiều phiên thực hành.

---

### D. Productivity — Nhóm Nền Tự Động Kích Hoạt (2 Model-Invoked Skills)

26. **`grilling`**
    - **Tác dụng**: Động cơ phỏng vấn cốt lõi: dựng cây quyết định (*design tree*), gom toàn bộ câu hỏi ở biên đã đủ điều kiện (*frontier*) vào từng vòng hỏi đánh số kèm phương án khuyến nghị (đặt câu hỏi sao cho trả lời *"yes"* luôn đồng nghĩa chọn phương án khuyến nghị), phân định rõ *dữ kiện trong repo là việc Agent tự tra cứu, quyết định thiết kế mới là việc hỏi người dùng*.
    - **Khi nào kích hoạt**: Chạy bên dưới `/grill-me`, `/grill-with-docs`, `/triage`, `/wayfinder`, `/improve-codebase-architecture`, hoặc tự kích hoạt khi người dùng yêu cầu "grill" kế hoạch.

27. **`writing-for-agents`** *(thay thế `/writing-great-skills`)*
    - **Tác dụng**: Quy chuẩn biên soạn mọi tài liệu dành cho Agent đọc: `SKILL.md` (kèm `SKILL-MECHANICS.md` về frontmatter, phân loại user-invoked vs model-invoked, router skills), `AGENTS.md` / `CLAUDE.md`, và các tài liệu được trỏ tới bằng *context pointers*.
    - **Khi nào kích hoạt**: Tự động kích hoạt khi tạo mới hoặc chỉnh sửa skill, `AGENTS.md`, `CLAUDE.md` hoặc tài liệu hướng dẫn Agent.

---

### E. Skill Mở Rộng Riêng Của Dự Án (Project Extensions)

Ngoài 27 skills upstream kể trên, thư mục `.agents/skills/` của dự án duy trì 2 skill mở rộng độc lập (không sửa đổi file upstream):
- **`model-routing`**: Chấm hạng model (`Nhẹ` / `Vừa` / `Mạnh`) cho từng phiên chat hoặc dòng `**Model tier:**` trong mỗi ticket, đối chiếu qua bảng quy đổi tên model tại [docs/agents/model-routing.md](agents/model-routing.md).
- **`ios-bento-pwa-architecture`**: Bản thiết kế chuẩn kiến trúc Framework7 v9 iOS Editorial Bento PWA & phân tầng hướng React Native (Expo) của dự án.

---

## 3. Bản Đồ Phối Hợp Xuyên Suốt Vòng Đời Dự Án

```mermaid
flowchart TD
    Setup["Khởi Tạo Repo (1 lần): /setup-matt-pocock-skills"] --> Router{"Bài toán thuộc dạng nào?"}

    Router -->|"Ý tưởng rất lớn, còn mù mờ"| Wayfinder["/wayfinder (Bản đồ Decision Tickets)"]
    Wayfinder -->|"Lộ trình đã sáng"| Spec
    Router -->|"Cần tra cứu / hỏi bên ngoài"| Prep["/research hoặc /to-questionnaire"]
    Prep --> Grill

    Router -->|"Tính năng / ý tưởng trong repo"| Grill["/grill-with-docs (Cập nhật GLOSSARY.md + ADR)"]

    subgraph DesignWindow ["1 Cửa Sổ Ngữ Cảnh Thiết Kế Liền Mạch (Smart Zone ~150k)"]
        Grill --> NeedProto{"Cần kiểm chứng State/UI chạy thực tế?"}
        NeedProto -->|"Có"| ProtoFlow["/handoff -> Phiên riêng /prototype -> /handoff kết quả về"]
        ProtoFlow --> MultiCheck
        NeedProto -->|"Không"| MultiCheck{"Cần chia nhiều phiên build?"}
        MultiCheck -->|"Có"| Spec["/to-spec (Xuất spec.md)"]
        Spec --> Tickets["/to-tickets (Sinh đồ thị Tickets + Model tier)"]
    end

    MultiCheck -->|"Không (Nhỏ gọn)"| DirectImpl["/implement ngay trong phiên"]

    Tickets -->|"Làm từng ticket (/clear giữa mỗi ticket)"| SingleImpl["Phiên mới: /implement <ticket>"]
    Tickets -->|"Chạy tự động cả đồ thị bằng Subagents"| BatchImpl["Phiên mới: /implement-spec <spec>"]

    subgraph BuildLoop ["Chu Trình Thực Thi & Kiểm Định"]
        DirectImpl --> TDD["tdd (Red-Green-Refactor) + codebase-design"]
        SingleImpl --> TDD
        BatchImpl --> TDD
        TDD --> Review["code-review (Song song 2 trục: Standards + Spec)"]
        Review --> PR["Commit / Tạo PR (tự nạp skill pr)"]
    end

    PR --> Retro["/retro (Cải tiến môi trường & quy chuẩn cho Agent)"]

    BugReport["Issue / PR thô từ bên ngoài"] -->|"/triage"| SingleImpl
    HardBug["Lỗi khó / Trôi hiệu năng"] -->|"diagnosing-bugs"| Retro
    Upkeep["Bảo trì định kỳ"] -->|"/improve-codebase-architecture"| Grill
```

### Bảng Tóm Tắt Vận Hành Theo Tình Huống

| Tình Huống | Chuỗi Lệnh Kích Hoạt | Quy Tắc Bối Cảnh (Context Rule) |
| :--- | :--- | :--- |
| **Khởi tạo repo mới** | `/setup-matt-pocock-skills` | Chạy 1 lần duy nhất, commit `AGENTS.md` và `docs/agents/` lên Git. |
| **Bài toán quá lớn / mù mờ** | `/wayfinder` $\rightarrow$ `/to-spec` $\rightarrow$ `/to-tickets` | Giải quyết từng decision ticket trên `map.md` trước, sau đó mới gom thành `spec.md`. |
| **Thiết kế tính năng chuẩn** | `/grill-with-docs` $\rightarrow$ `/to-spec` $\rightarrow$ `/to-tickets` | **Giữ chung 1 cửa sổ ngữ cảnh liền mạch** cho đến khi xuất xong toàn bộ tickets. |
| **Thử nghiệm Prototype** | `/handoff` $\rightarrow$ `/prototype` $\rightarrow$ `/handoff` | Chạy prototype ở phiên/nhánh riêng để không làm loãng phiên thiết kế chính. |
| **Thực thi từng Ticket** | `/implement <ticket-path>` | **Mở phiên chat mới (`/clear`) cho mỗi ticket**, chọn model theo dòng `Model tier:`. |
| **Thực thi trọn gói cả Spec** | `/implement-spec <spec-path>` | Phiên điều phối giao việc cho các subagent mới chạy song song trên *frontier*. |
| **Review nhánh / PR** | `/code-review` + `pr` | Chạy độc lập 2 subagent Standards & Spec; soạn PR có bằng chứng before/after. |
| **Chẩn đoán Bug khó** | `diagnosing-bugs` $\rightarrow$ `/retro` | Phải có lệnh tái hiện đỏ 100% trước khi sửa; xong chạy `/retro` để chặn lỗi tái diễn. |
| **Phân loại Issue ngoài** | `/triage` | Chỉ dùng cho issue/PR thô chưa qua `/to-tickets`. |
| **Tái cấu trúc kiến trúc** | `/improve-codebase-architecture` | Xuất báo cáo HTML cơ hội làm sâu module, chọn 1 mục để đưa vào `/grill-with-docs`. |

---

## 4. Quản Lý Ranh Giới Giai Đoạn (Phase Boundaries) & Đồng Bộ Liên Máy

### A. Cây Quyết Định 5 Lựa Chọn Tại Ranh Giới Giai Đoạn (`PHASE-BOUNDARIES.md`)

Chỉ quyết định chuyển ngữ cảnh **tại ranh giới khi kết thúc một pha** (không bao giờ `/compact` lưng chừng giữa pha). Xét lần lượt từ trên xuống dưới — lựa chọn đầu tiên trả lời **Có** là phương án tối ưu:

1. **`Continue` (Tiếp tục ngay trong phiên hiện tại)**: Pha kế tiếp cần toàn bộ lập luận gốc (*primary source*) của pha vừa xong và cửa sổ vẫn nằm gọn trong *Smart Zone* (~150k tokens)? $\rightarrow$ **Ở lại phiên hiện tại** (ví dụ: từ `/grill-with-docs` sang `/to-spec` và `/to-tickets`, hoặc `/implement` cho thay đổi nhỏ). Không tốn chi phí, không thất thoát thông tin.
2. **`/clear` (Xoá sạch cửa sổ ngữ cảnh)**: Ngữ cảnh hiện tại không còn cần cho việc tiếp theo (mọi quyết định đã được kết tinh vào `spec.md`, `issues/NN-*.md`, `GLOSSARY.md`, `docs/adr/`)? $\rightarrow$ **Xoá/mở phiên mới tinh** (ví dụ: chuyển từ `/to-tickets` sang từng ticket `/implement`, hoặc giữa hai ticket độc lập).
3. **`/handoff` (Xuất file bàn giao tạm mang đi)**: Bạn cần chuyển sang công cụ Agent khác (*new harness*), chuyển sang thư mục/repo khác, gửi cho đồng nghiệp, hoặc tách nhánh xử lý việc phụ phát sinh giữa pha? $\rightarrow$ **Chạy `/handoff`** để xuất file Markdown có đóng dấu thời gian ra thư mục tạm OS (`$TMPDIR`/`/tmp` hoặc `%TEMP%`).
4. **`Subagent` (Uỷ thác tác vụ khép kín chạy AFK)**: Công việc được đóng khung đủ chặt để chạy tự động không cần người dùng điều hướng từng bước (như `research`, `code-review`, hay từng ticket trong `/implement-spec`)? $\rightarrow$ **Giao cho Subagent** để giữ sạch phiên chính.
5. **`/compact` (Nén ngữ cảnh kèm chỉ dẫn)**: Vẫn cần ngữ cảnh cũ, cùng công cụ, cùng thư mục và cần bạn tương tác trực tiếp nhưng token đã tiệm cận giới hạn *Smart Zone*? $\rightarrow$ **Dùng `/compact`** kèm hướng dẫn rõ mục tiêu pha tiếp theo.

### B. Quy Trình Làm Việc Liên Máy (Cross-PC Sync Qua Git)

Vì `/handoff` được thiết kế lưu ở thư mục tạm của hệ điều hành cho mục đích chuyển phiên/công cụ cục bộ, việc chuyển đổi mượt mà giữa nhiều máy tính (ví dụ PC văn phòng $\leftrightarrow$ Laptop cá nhân) dựa hoàn toàn vào **Hệ Thống Tư Liệu Sơ Cấp Trên Git**:

1. **Tầng Tri Thức Miền & Quy Chuẩn (`GLOSSARY.md`, `docs/adr/`, `AGENTS.md`, `docs/agents/`)**: Lưu giữ toàn bộ từ điển nghiệp vụ, quyết định kiến trúc và luật dự án.
2. **Tầng Đặc Tả & Đồ Thị Công Việc (`.scratch/<feature-slug>/`)**: Lưu giữ `spec.md`, `map.md` (nếu dùng `/wayfinder`), danh sách ticket `issues/NN-<slug>.md` kèm `Status:`, `Model tier:`, `Blocked by:` và lịch sử dưới mục `## Comments`, cùng bảng điều phối tại `.scratch/README.md`.
3. **Thao tác khi đổi máy**:
   - **Trước khi rời máy cũ**: Hoàn tất bước hiện tại hoặc cập nhật trạng thái vào mục `## Comments` của ticket đang mở trong `.scratch/<feature-slug>/issues/`, sau đó `git add`, `git commit` và `git push`. (Nếu đang dở dang giữa chừng chưa tiện ghi vào ticket, có thể chạy `/handoff` rồi đính nội dung cần thiết vào comment của ticket hoặc gửi file tạm qua kênh cá nhân).
   - **Khi mở máy mới**: `git pull`, mở phiên chat mới với hạng model tương ứng trên ticket và gọi `/implement .scratch/<feature-slug>/issues/<NN>-<slug>.md`. Agent đọc trực tiếp ticket + `spec.md` + `GLOSSARY.md` để tiếp tục tức thì mà không cần quét lại toàn bộ dự án.

---

## 5. Cấu Trúc Thư Mục Chuẩn Trong Dự Án

```text
meal-pilot/
├── .agents/
│   └── skills/                      # 27 skills chuẩn mattpocock/skills + 2 skills mở rộng dự án
├── .scratch/                        # Issue tracker cục bộ được quản lý trên Git
│   ├── README.md                    # Bảng Frontier theo dõi tiến độ & Model tier các tickets
│   └── <feature-slug>/              # Mỗi tính năng / hạng mục một thư mục riêng
│       ├── spec.md                  # Bản đặc tả sinh từ /to-spec (hoặc map.md từ /wayfinder)
│       └── issues/                  # Các ticket lát cắt dọc sinh từ /to-tickets
│           ├── 01-<slice-a>.md      # Status: ready-for-agent | Model tier: Vừa
│           └── 02-<slice-b>.md      # Blocked by: 01
├── docs/
│   ├── adr/                         # Architecture Decision Records (0001-*.md, ...)
│   ├── agents/                      # Cấu hình chuẩn sinh bởi /setup-matt-pocock-skills & mở rộng
│   │   ├── domain.md                # Quy tắc đọc GLOSSARY.md & docs/adr/
│   │   ├── issue-tracker.md         # Quy ước Local Markdown tracker & Wayfinding
│   │   ├── model-routing.md         # Bảng quy đổi hạng Nhẹ/Vừa/Mạnh -> tên model thực tế
│   │   ├── skills-source.md         # Commit nguồn & hướng dẫn cập nhật upstream
│   │   ├── swarm-playbook.md        # Hướng dẫn phối hợp đa agent (Swarm)
│   │   └── triage-labels.md         # Bảng ánh xạ 5 vai trò triage chuẩn
│   └── MATTPOCOCK_SKILLS_GUIDE.md   # Tài liệu hướng dẫn toàn diện này
├── GLOSSARY.md                      # Từ điển thuật ngữ miền (Ubiquitous Language)
├── AGENTS.md                        # Quy chuẩn kỹ thuật & chỉ dẫn gốc cho AI Agents
└── src/                             # Mã nguồn ứng dụng
```

---

## 6. 10 Nguyên Tắc Vàng (Gold Rules) Cho Developer & AI Agent

1. **Luôn khởi đầu thiết kế trong repo bằng `/grill-with-docs`**: Để mọi thuật ngữ mới tự động kết tinh vào `GLOSSARY.md` và mọi quyết định khó đảo ngược được ghi vào `docs/adr/` ngay trong lúc thảo luận.
2. **Giữ liền mạch phiên thiết kế, tách sạch phiên lập trình**: Không xoá hay nén ngữ cảnh giữa chừng từ `/grill-with-docs` $\rightarrow$ `/to-spec` $\rightarrow$ `/to-tickets`; nhưng ngay khi bắt đầu `/implement` từng ticket, hãy mở phiên chat mới sạch ngữ cảnh.
3. **Chỉ lập trình trên Ticket đã sẵn sàng (`ready-for-agent`)**: Ticket sinh từ `/to-tickets` mặc định đã sẵn sàng; còn issue/bug thô từ bên ngoài bắt buộc phải đi qua `/triage` trước khi đưa vào `/implement`.
4. **Tuân thủ Red-Green-Refactor qua Public Interface (`tdd`)**: Viết từng test hành vi thất bại một tại các *seam* sạch, viết code tối thiểu để pass rồi mới refactor; tuyệt đối không viết trước hàng loạt test rỗng và không test chi tiết nội bộ.
5. **Ưu tiên Deep Modules (`codebase-design`)**: Thiết kế module có giao diện nhỏ, đơn giản nhưng ẩn chứa nhiều năng lực xử lý bên trong, giảm rò rỉ thông tin (*information leakage*) giữa các tầng.
6. **Thống nhất từ vựng theo `GLOSSARY.md`**: Mọi tên kiểu dữ liệu, hàm, biến, tiêu đề ticket, test case và trao đổi đều phải dùng đúng thuật ngữ trong `GLOSSARY.md`; dùng `/wait-what` ngay khi giải thích bị rối hoặc lệch thuật ngữ.
7. **Không sửa Bug mù khi chưa có vòng lặp tái hiện đỏ (`diagnosing-bugs`)**: Luôn ẩn dữ liệu nhạy cảm (`<REDACTED>`), dựng lệnh tái hiện lỗi đỏ 100% và kiểm chứng đột biến trước khi đụng vào mã nguồn sửa lỗi.
8. **Luôn chạy kiểm định 2 trục `code-review` trước khi chốt nhánh**: Tách bạch rõ lỗi vi phạm quy chuẩn dự án/code smells (**Standards**) với lỗi thiếu hụt hoặc dư thừa so với yêu cầu đặc tả (**Spec**).
9. **Khép vòng học hỏi bằng `/retro`**: Sau những phiên build phức tạp hoặc sửa bug nặng, chạy `/retro` để biến sai sót lặp lại thành kiểm tra tự động hoặc quy chuẩn trong `AGENTS.md` / coding standards.
10. **Gọi `/ask-matt` khi phân vân quy trình & chọn đúng hạng Model (`model-routing`)**: Dùng `/ask-matt` để tra cứu đúng luồng đi hoặc cách xử lý ranh giới pha, và mở phiên chat theo đúng dòng `Model tier:` đã chấm trên từng ticket.
