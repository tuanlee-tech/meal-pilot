# Hướng Dẫn Sử Dụng Bộ 19 Matt Pocock Skills (Standard Engineering Playbook)

Tài liệu này là quy chuẩn kỹ thuật và quy trình vận hành toàn diện cho bộ **19 skills** (`mattpocock/skills`) áp dụng trên Antigravity và các trợ lý AI Agent. Hướng dẫn thiết lập tư duy lập trình chuyên nghiệp, tối ưu hoá quản lý bối cảnh (context hygiene), đồng bộ trạng thái làm việc xuyên máy (cross-PC context preservation), và xây dựng hệ thống phần mềm có độ tin cậy cao dựa trên các nguyên lý kiến trúc cốt lõi (*Deep Modules*, *Clean Seams*, *Tracer Bullets*).

> [!NOTE]
> Bản skill cài đặt thực tế trong `.agents/skills/` (commit `72188b2`) là phiên bản mới hơn tài liệu gốc bên dưới và có một số thay đổi tên gọi: dùng `GLOSSARY.md` thay cho `CONTEXT.md`, `/to-spec` thay cho `/to-prd`, `/to-tickets` thay cho `/to-issues`; các nhãn triage không có tiền tố `status:` (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`); mỗi ticket local lưu tại `.scratch/<feature-slug>/issues/NN-<slug>.md`. Ngoài ra, bộ cài mới bổ sung thêm các skill `code-review`, `implement-spec`, `wayfinder`, `research`, `retro`, `pr`, `wizard`, `to-questionnaire`, `wait-what`, và skill `/handoff` lưu file bàn giao vào thư mục tạm của hệ điều hành (`%TEMP%` trên Windows / `$TMPDIR` trên Linux/macOS) thay vì `.scratch/HANDOFF.md`. Quy ước chuẩn đang áp dụng cho repo xem tại [AGENTS.md](../AGENTS.md) mục **Agent skills** và thư mục [docs/agents/](agents/).

---

## 1. Giới Thiệu Tổng Quan & Động Lực

Bộ 19 skills của Matt Pocock không phải là các công cụ đơn lẻ mà tạo thành một **hệ sinh thái khép kín (Autonomous & Interactive Workflow Ecosystem)** hỗ trợ toàn bộ vòng đời phát triển phần mềm:

- **Bảo tồn bối cảnh (Context Hygiene)**: Phân tách rõ ràng giữa giai đoạn **Quy hoạch/Thiết kế** (cần context lớn để tư duy) và giai đoạn **Thực thi/Implement** (cần context ngắn, sạch để tránh trôi thông tin và giảm sycophancy).
- **Phân rã công việc chuẩn mực**: Ép cắt tính năng theo lát cắt dọc (*Vertical Slices / Tracer Bullets*) xuyên suốt từ Data -> Logic -> UI -> Test, thay vì cắt ngang theo tầng (Layered Slices).
- **Lập trình hướng kiểm thử (Strict TDD)**: Đảm bảo kiểm thử hành vi (*Behavior-driven*) thông qua giao diện công khai (*Public Interface*), tuân thủ nghiêm ngặt chu trình Red-Green-Refactor.
- **Làm việc linh hoạt liên máy (Cross-PC Handoff)**: Đồng bộ tri thức dự án qua tập tin cố định trên Git (`CONTEXT.md`, `docs/adr/`, `.scratch/HANDOFF.md`), giúp đổi PC hoặc đổi ca làm việc tức thì mà không cần scan lại codebase.

---

## 2. Danh Mục Chi Tiết 19 Skills (Phân Loại Theo Phân Tầng Kích Hoạt)

Bộ skills gồm **12 lệnh do người dùng chủ động gọi (User-Invoked Slash Commands)** và **7 skill nền / công cụ tự động kích hoạt ngầm (Model-Invoked Sub-Skills & Independent Utilities)**.

### A. Nhóm Quy Hoạch & Thiết Kế (User-Invoked)

1. **`/setup-matt-pocock-skills`**
   - **Tác dụng**: Khởi tạo hạ tầng lưu trữ ticket (`.scratch/` hoặc GitHub Issues), bộ nhãn trạng thái (`status:backlog`, `status:ready-for-agent`, `status:in-progress`, `status:done`, `status:blocked`), và cấu hình tài liệu `CONTEXT.md` + `docs/adr/` vào `AGENTS.md`.
   - **Khi nào dùng**: Chạy đúng 1 lần đầu tiên khi tiếp nhận hoặc khởi tạo repository.

2. **`/grill-me`**
   - **Tác dụng**: Phỏng vấn vặn sườn người dùng từng câu một để làm sáng tỏ ý tưởng, yêu cầu ẩn, ràng buộc kỹ thuật và rủi ro sản phẩm **khi chưa có codebase**.
   - **Đặc điểm**: Chỉ trao đổi hội thoại, KHÔNG ghi tập tin vào đĩa.
   - **Khi nào dùng**: Khi mới nảy ra ý tưởng mới, chuẩn bị khởi chạy dự án hoặc module độc lập.

3. **`/grill-with-docs`**
   - **Tác dụng**: Phỏng vấn vặn sườn thiết kế **khi đã có codebase**. Tự động kích hoạt sub-skill `domain-modeling` để cập nhật thuật ngữ nghiệp vụ (*Ubiquitous Language*) vào `CONTEXT.md` và ghi nhận quyết định kiến trúc quan trọng vào `docs/adr/ADR-xxx.md`.
   - **Khi nào dùng**: Khi chuẩn bị làm tính năng mới trên codebase hiện có.

4. **`/prototype`**
   - **Tác dụng**: Lập trình bản nháp thử nghiệm dùng xong bỏ (throwaway prototype) để kiểm chứng logic/state phức tạp (bằng terminal app nhỏ) hoặc giao diện UI (bằng trang toggle thử nghiệm).
   - **Khi nào dùng**: Khi thiết kế còn mơ hồ, cần kiểm chứng tính khả thi kỹ thuật trước khi chốt PRD.

5. **`/to-prd`**
   - **Tác dụng**: Gom toàn bộ nội dung thảo luận từ `/grill-me`, `/grill-with-docs` hoặc kết quả thử nghiệm từ `/prototype` thành bản đặc tả PRD chuẩn. Định danh rõ các điểm nối (*Seam*) để phục vụ kiểm thử.
   - **Khi nào dùng**: Sau khi đã hoàn tất làm rõ yêu cầu và thiết kế.

6. **`/to-issues`**
   - **Tác dụng**: Chuyển đổi PRD hoặc bản kế hoạch thành các ticket độc lập theo lát cắt dọc (*Vertical Slices / Tracer Bullets*). Đánh nhãn `status:ready-for-agent` và thiết lập quan hệ phụ thuộc (`Blocked by`).
   - **Khi nào dùng**: Sau khi hoàn thành `/to-prd` để chuẩn bị cho giai đoạn lập trình.

---

### B. Nhóm Code, Debug & Git Hàng Ngày (Model-Invoked / User-Invoked)

7. **`/implement`**
   - **Tác dụng**: Nhận 1 ticket chuẩn (`status:ready-for-agent`), mở phiên chat sạch context, tự động gọi `/tdd` và `codebase-design`, chạy typecheck và unit test liên tục, hoàn tất công việc và commit vào Git.
   - **Khi nào dùng**: Khi bắt đầu lập trình cho từng ticket cụ thể.

8. **`/tdd`**
   - **Tác dụng**: Ép buộc quy trình Red-Green-Refactor cuốn chiếu: Viết 1 test hành vi thất bại qua public interface -> Viết mã tối thiểu để test pass -> Refactor mã -> Lập lại. Nghiêm cấm tạo hàng loạt test rỗng.
   - **Khi nào dùng**: Tự động được gọi bởi `/implement` hoặc gọi thủ công khi code tính năng core.

9. **`/diagnosing-bugs`**
   - **Tác dụng**: Quy trình chẩn đoán và khắc phục lỗi khó / trôi hiệu năng. Bắt buộc tạo vòng lặp tái hiện lỗi đỏ 100% (*Failing Test* hoặc *Script curl*) trước khi sửa code.
   - **Khi nào dùng**: Khi phát hiện bug trong quá trình phát triển hoặc nhận báo cáo sự cố từ production.

10. **`/resolving-merge-conflicts`**
    - **Tác dụng**: Giải quyết xung đột Git merge/rebase bằng cách trích xuất lịch sử commit và nội dung ticket của cả 2 nhánh để hiểu rõ ý đồ gốc, sau đó sửa xung đột và chạy lại toàn bộ test suite.
    - **Khi nào dùng**: Khi xảy ra xung đột nhánh trong Git.

---

### C. Nhóm Kiến Trúc & Vận Hành Dài Hạn (User-Invoked)

11. **`/improve-codebase-architecture`**
    - **Tác dụng**: Quét toàn bộ codebase để phát hiện module nông/rối (*Shallow Modules*), xuất báo cáo HTML trực quan các điểm cần gom thành *Deep Modules*, phỏng vấn người dùng để lựa chọn phương án refactor tối ưu.
    - **Khi nào dùng**: Trước các đợt nâng cấp lớn, chuyển đổi framework, hoặc xử lý nợ kỹ thuật định kỳ.

12. **`/triage`**
    - **Tác dụng**: Phân loại các issue, báo cáo lỗi hoặc yêu cầu tính năng từ bên ngoài qua hệ thống 5 nhãn trạng thái để biến thành ticket chuẩn `status:ready-for-agent`.
    - **Khi nào dùng**: Khi nhận báo cáo từ người dùng hoặc contributor bên ngoài.

13. **`/handoff`**
    - **Tác dụng**: Cô đọng toàn bộ tiến trình, quyết định kỹ thuật và công việc còn dở dang của phiên chat hiện tại vào tập tin `.scratch/HANDOFF.md`, hỗ trợ chuyển giao ca làm việc hoặc đổi PC sạch bối cảnh.
    - **Khi nào dùng**: Trước khi đổi PC, chuyển phiên chat mới, hoặc kết thúc ca làm việc.

---

### D. Nhóm Sub-Skills Nền & Utility Độc Lập

14. **`grilling`** *(Sub-skill nền)*
    - **Tác dụng**: Động cơ điều khiển phỏng vấn hỏi từng câu một, phân tích rủi ro và truy vết yêu cầu ẩn. Được sử dụng ngầm bởi `/grill-me` và `/grill-with-docs`.

15. **`domain-modeling`** *(Sub-skill nền)*
    - **Tác dụng**: Động cơ chuẩn hoá thuật ngữ nghiệp vụ (*Ubiquitous Language*), trích xuất entities/value objects vào `CONTEXT.md` và ghi chép ADRs. Được sử dụng ngầm bởi `/grill-with-docs`.

16. **`codebase-design`** *(Sub-skill nền)*
    - **Tác dụng**: Bộ nguyên lý thiết kế phần mềm bền vững bao gồm 8 khái niệm: *Deep Modules, Shallow Modules, Interface vs Implementation, Depth, Seam, Information Leakage, Temporal Hiding, Adapter Pattern*. Được tự động nạp bởi `/tdd` và `/improve-codebase-architecture`.

17. **`/ask-matt`** *(Utility)*
    - **Tác dụng**: Trợ lý định tuyến quy trình. Khi người dùng không chắc chắn tình huống hiện tại nên dùng skill nào, `/ask-matt` sẽ phân tích bối cảnh và chỉ định chính xác lệnh cần gọi.

18. **`/teach`** *(Utility)*
    - **Tác dụng**: Biến thư mục trống thành không gian tự học công nghệ mới nhiều buổi (sinh bài giảng HTML tương tác, cheat sheet và nhật ký theo dõi tiến bộ).

19. **`/writing-great-skills`** *(Utility)*
    - **Tác dụng**: Bộ tài liệu và quy chuẩn kỹ thuật để tự đóng gói, kiểm thử và tối ưu hoá các `SKILL.md` custom của cá nhân hoặc dự án.

---

## 3. Bản Đồ Phối Hợp Xuyên Suốt Vòng Đời Dự Án (Phases 0–6)

```mermaid
flowchart TD
    Phase0["Giai Đoạn 0: Ý Tưởng & Thử Nghiệm"] -->|"/grill-me hoặc /teach"| Phase1
    Phase1["Giai Đoạn 1: Khởi Tạo Dự Án Chuẩn"] -->|"/setup-matt-pocock-skills"| Phase2
    
    subgraph Phase2 ["Giai Đoạn 2: Thiết Kế & Lập Kế Hoạch (1 Chat Duy Nhất)"]
        P2_1["/grill-with-docs"] --> P2_Check{"Cần thử UI/State?"}
        P2_Check -->|Có| P2_Proto["/prototype"] --> P2_PRD["/to-prd"]
        P2_Check -->|Không| P2_PRD
        P2_PRD --> P2_Issues["/to-issues"]
    end
    
    Phase2 -->|Đóng Chat Thiết Kế| Phase3
    
    subgraph Phase3 ["Giai Đoạn 3: Lập Trình Sản Xuất (Mỗi Ticket = 1 Chat Mới)"]
        P3_1["Mở Chat Mới"] --> P3_2["/implement <ticket-id>"]
        P3_2 -->|Tự động nạp| P3_TDD["/tdd + codebase-design"]
        P3_TDD --> P3_Done["Commit & Đóng Chat"]
    end
    
    Phase3 -->|Phát sinh Bug| Phase4A["/diagnosing-bugs"]
    Phase3 -->|Xung đột Git| Phase4B["/resolving-merge-conflicts"]
    
    Phase3 -->|Nợ kỹ thuật / Nâng cấp lớn| Phase5["/improve-codebase-architecture"]
    Phase5 --> Phase2
    
    Phase3 -->|Nhận Feedback / Bug ngoài| Phase6["/triage"] --> Phase3
```

### Chi Tiết Hoạt Động Theo Giai Đoạn

| Giai Đoạn | Công Việc Cụ Thể | Chuỗi Lệnh Kích Hoạt | Quy Tắc Bối Cảnh (Context Rule) |
| :--- | :--- | :--- | :--- |
| **GĐ 0: Ý Tưởng Mới** | Khám phá ý tưởng, học công nghệ mới chưa có repo. | `/grill-me`, `/teach` | Thảo luận tự do, không tạo file dự án. |
| **GĐ 1: Khởi Tạo** | Khởi tạo cấu trúc ticket và tài liệu chuẩn cho repo. | `/setup-matt-pocock-skills` | Chạy 1 lần duy nhất, commit `AGENTS.md` lên Git. |
| **GĐ 2: Thiết Kế** | Phỏng vấn thiết kế, tạo prototype, sinh PRD & Vertical Issues. | `/grill-with-docs` $\rightarrow$ `/prototype` $\rightarrow$ `/to-prd` $\rightarrow$ `/to-issues` | **Giữ 1 phiên chat duy nhất** cho toàn bộ Giai đoạn 2. |
| **GĐ 3: Lập Trình** | Thực thi từng ticket lập trình cụ thể. | `/implement <ticket-id>` | **Mỗi ticket 1 chat mới sạch sẽ**. Kết thúc ticket là đóng chat. |
| **GĐ 4: Debug & Git** | Xử lý sự cố khó hoặc xung đột nhánh Git. | `/diagnosing-bugs`, `/resolving-merge-conflicts` | Mở phiên chat riêng biệt, không nhồi chung vào chat lập trình tính năng. |
| **GĐ 5: Tái Cấu Trúc** | Đánh giá độ sâu module, refactor kiến trúc trước khi nâng cấp. | `/improve-codebase-architecture` | Chạy trên codebase ổn định, xuất báo cáo HTML phân tích. |
| **GĐ 6: Triage** | Phân loại issue/PR từ bên ngoài thành ticket chuẩn. | `/triage` | Chỉ áp dụng cho yêu cầu mới phát sinh chưa qua quy trình GĐ 2. |

---

## 4. Quy Trình Làm Việc Liên Máy & Bảo Tồn Context (Cross-PC Handoff Protocol)

Để đảm bảo có thể chuyển đổi giữa các máy tính (ví dụ: từ PC cơ quan sang Laptop cá nhân) mà không làm trôi bối cảnh và không tốn chi phí scan lại toàn bộ codebase, áp dụng **Cơ Chế Đồng Bộ 3 Tầng**:

```
+-----------------------------------------------------------------------+
| TẦNG 1: TRI THỨC CỐ ĐỊNH (Git Repository)                              |
| - CONTEXT.md (Thuật ngữ nghiệp vụ Ubiquitous Language)                 |
| - docs/adr/ADR-xxx.md (Bản ghi quyết định kiến trúc)                    |
| - AGENTS.md (Quy chuẩn dự án & chỉ dẫn Agent)                         |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
| TẦNG 2: HÀNG ĐỜI CÔNG VIỆC (Issue Tracker / Scratch Files)             |
| - .scratch/tickets/ (Hoặc GitHub Issues)                              |
| - Đầy đủ nhãn: status:ready-for-agent, status:in-progress             |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
| TẦNG 3: TRẠNG THÁI DỞ DANG (Work-In-Progress Handoff)                  |
| - Chạy /handoff trước khi rời máy                                     |
| - Sinh tập tin .scratch/HANDOFF.md                                    |
| - Commit & Push nhánh làm việc hiện tại lên Git                       |
+-----------------------------------------------------------------------+
```

### Các Bước Thực Hiện Khi Đổi PC:
1. **Tại máy cũ (Trước khi ngắt kết nối)**:
   - Chạy lệnh `/handoff`. AI Agent sẽ tóm tắt: *Việc đã xong*, *Việc đang làm dở*, *Các quyết định vừa chốt*, và *Bước tiếp theo cần làm*.
   - Nội dung được ghi tự động vào `.scratch/HANDOFF.md`.
   - Thực hiện: `git add . && git commit -m "wip: handoff before PC switch" && git push`.
2. **Tại máy mới (Sau khi mở máy)**:
   - Thực hiện: `git pull`.
   - Mở cửa sổ Antigravity mới, gán prompt: *"Đọc file .scratch/HANDOFF.md và tiếp tục ticket đang dở."*
   - AI Agent ngay lập tức nắm trọn bối cảnh làm việc mà không cần scan lại dự án.

---

## 5. Quy Tắc Vận Hành Context Hygiene & Smart Zone

Một trong những nguyên nhân chính khiến AI Agent tạo ra code rác hoặc đồng ý nhắm mắt với phương án sai của người dùng (*Sycophancy*) là do **Bối cảnh bị ô nhiễm (Context Pollution)** khi phiên chat quá dài.

### Nguyên Tắc Smart Zone:

```
[ Phiên Chat Thiết Kế (GĐ 2) ] 
  - Token count: ~100k - 150k tokens
  - Mục đích: Thảo luận sâu, hỏi vặn, chốt PRD
  - Kết quả: Sinh các file Ticket trong .scratch/tickets/
  ---> HÀNH ĐỘNG: ĐÓNG CHAT NGAY SAU KHI XONG /to-issues

               |
               v (Mở phiên chat mới tinh)

[ Phiên Chat Lập Trình /implement (GĐ 3) ]
  - Token count: ~5k - 20k tokens (Cực sạch)
  - Nạp dữ liệu: Chỉ đọc Ticket file + CONTEXT.md + Code liên quan
  - Kết quả: Code chuẩn, test pass 100%, commit Git
  ---> HÀNH ĐỘNG: ĐÓNG CHAT KHI TICKET HOÀN THÀNH
```

---

## 6. Cấu Trúc Thư Mục Chuẩn Dự Án

Khi áp dụng bộ 19 skills, cấu trúc quản lý tài liệu và trạng thái trong dự án được tổ chức như sau:

```text
my-project/
├── .scratch/                        # Thư mục chứa trạng thái công việc tạm & ticket
│   ├── tickets/                     # Chứa các Vertical Slice Issues
│   │   ├── ISSUE-001.md             # status: ready-for-agent
│   │   └── ISSUE-002.md             # status: in-progress
│   └── HANDOFF.md                   # Tập tin bàn giao ca làm việc liên máy
├── docs/
│   ├── adr/                         # Architecture Decision Records
│   │   ├── ADR-001-state-mgmt.md
│   │   └── ADR-002-database.md
│   ├── agents/                      # Chỉ dẫn riêng cho từng loại Agent
│   └── MATTPOCOCK_SKILLS_GUIDE.md   # Tài liệu hướng dẫn này
├── CONTEXT.md                       # Từ điển nghiệp vụ Ubiquitous Language & Domain Map
├── AGENTS.md                        # Quy chuẩn làm việc chung cho AI Agents
└── src/                             # Mã nguồn ứng dụng
```

---

## 7. 10 Nguyên Tắc Vàng (Gold Rules) Cho Developer & AI Agent

1. **Không lập trình khi chưa có Ticket chuẩn**: Mọi việc code ở Giai đoạn 3 bắt buộc phải xuất phát từ một ticket có nhãn `status:ready-for-agent` sinh ra bởi `/to-issues` hoặc `/triage`.
2. **Tuyệt đối giữ phiên chat `/implement` sạch bối cảnh**: Mở cửa sổ chat mới cho mỗi ticket. Không dùng lại chat thiết kế cũ để code.
3. **Tuân thủ Red-Green-Refactor**: Phải có 1 test thất bại đại diện cho hành vi người dùng qua Public Interface trước khi viết dòng code xử lý đầu tiên.
4. **Ưu tiên Deep Modules hơn Shallow Modules**: Thiết kế giao diện đơn giản (*Simple Interface*) nhưng giấu bên trong chức năng mạnh mẽ (*Complex Functionality*).
5. **Thống nhất Ubiquitous Language**: Tất cả tên biến, tên hàm, tên bảng và tài liệu phải đồng nhất với thuật ngữ ghi trong `CONTEXT.md`.
6. **Tái hiện lỗi 100% trước khi sửa bug**: Không đoán mò nguyên nhân. Phải viết được test hoặc script tái hiện lỗi đỏ trước khi gọi lệnh sửa code trong `/diagnosing-bugs`.
7. **Hiểu rõ lịch sử trước khi Resolve Conflict**: Trong `/resolving-merge-conflicts`, phải đọc lịch sử commit của cả 2 nhánh để giữ đúng ý đồ nghiệp vụ của cả hai bên.
8. **Luôn chạy `/handoff` trước khi đổi PC**: Bảo đảm mọi bối cảnh và quyết định dở dang được ghi lại vào `.scratch/HANDOFF.md` và push lên Git.
9. **Đóng chat ngay khi kết thúc giai đoạn**: Đóng phiên chat thiết kế sau `/to-issues`, đóng phiên chat lập trình sau khi ticket pass test và commit.
10. **Sử dụng `/ask-matt` khi lạc hướng**: Bất kể khi nào phân vân không biết bước tiếp theo nên làm gì, hãy gọi `/ask-matt` để nhận định hướng chuẩn.
