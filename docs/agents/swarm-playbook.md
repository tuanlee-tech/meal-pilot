# Swarm Playbook — MealPilot

Sổ tay ngắn dùng swarm trên repo MealPilot. Dành cho người mới, không cần thuộc lòng.

---

## 1. Swarm là gì? Khi nào dùng? So sánh mode khác

**Swarm = bàn làm việc chung + nhiều agent chuyên biệt cùng lúc.**

| Mode | Mô hình | Khi nào dùng |
|------|--------|--------------|
| **Single agent** (default) | 1 agent làm tuần tự | Task đơn giản, logic tuyến tính, không cần song song |
| **Subagent** (`invoke_subagent`) | 1 agent con độc lập, trả về kết quả | Cần tách context (research, đọc file nhiều, không muốn bẩn main context) |
| **Swarm** (`swarm add`) | Nhiều agent *song song* trên **shared board** (append-only) | Task lớn, chia lane rõ ràng, cần verify chéo, hoặc muốn "nhìn thấy" nhau làm việc |

**Dấu hiệu nên dùng swarm:**
- Task chia được **≥ 3 lane** không phụ thuộc lẫn nhau (Clean Lanes)
- Cần **adversarial review** (coder vs reviewer khác model/họ)
- Muốn **audit trail** công khai: ai làm gì, khi nào, kết quả ra sao
- Task chạy **dài** (nhiều giờ/ngày), agent rảnh = free idling, không tốn token

---

## 2. Bản đồ phân làn (Lane Map) cho MealPilot

Dựa trên `docs/agents/domain.md` → **Shared Chokepoints** vs **Clean Lanes**.

### Shared Chokepoints (chỉ 1 agent chạm tại một lúc)
| Vùng | Lý do | Agent sở hữu |
|------|-------|--------------|
| `src/store/` (Zustand) | State toàn app, race condition cao | `state-owner` |
| `src/config/` | Env, constants, feature flags | `config-owner` |
| `src/types/` | Type definitions dùng chung | `types-owner` |
| `package.json` / `pnpm-lock.yaml` | Deps, scripts | `deps-owner` |
| `vite.config.ts` / `tsconfig.json` | Build config | `build-owner` |

### Clean Lanes (song song an toàn)
| Lane | File glob | Agent gợi ý | Model tier |
|------|-----------|-------------|------------|
| `features/meal-plan` | `src/features/meal-plan/**` | `meal-plan-coder` | Mạnh |
| `features/shopping` | `src/features/shopping/**` | `shopping-coder` | Mạnh |
| `features/nutrition` | `src/features/nutrition/**` | `nutrition-coder` | Mạnh |
| `ui/components` | `src/components/**` | `ui-coder` | Vừa |
| `ui/pages` | `src/pages/**` | `page-coder` | Vừa |
| `tests/unit` | `tests/unit/**` | `test-writer` | Nhẹ |
| `tests/e2e` | `tests/e2e/**` | `e2e-writer` | Vừa |
| `docs/adr` | `docs/adr/**` | `scribe` | Nhẹ |
| `research` | (không ghi code) | `researcher` | Vừa |
| `security-audit` | (read-only) | `security-reviewer` | Mạnh |
| `perf-audit` | (read-only) | `perf-reviewer` | Mạnh |
| `a11y-audit` | (read-only) | `a11y-reviewer` | Vừa |

**Quy tắc:** Agent chỉ `write` trong lane của mình. `read` tự do. Chạm chokepoint → xin phép coordinator qua board.

---

## 3. Prompt mẫu (copy-paste, đổi tên lane)

### 3.1 Khởi tạo swarm + coordinator
```bash
# Terminal: tạo swarm tên "mealpilot-feat-xyz"
swarm title "MealPilot: Feature XYZ"
swarm add coordinator --model neon --brief "
Bạn là COORDINATOR cho feature XYZ.
- Sở hữu:_shared chokepoints (store, config, types, deps, build)
- Nhiệm vụ: phân lane, gán task, resolve conflict, merge cuối.
- Board append-only: ghi quyết định, blocker, done.
- Không viết code feature lane.
"
```

### 3.2 Thêm coder lane (ví dụ meal-plan)
```bash
swarm add meal-plan-coder --model opus --brief "
Lane: features/meal-plan (src/features/meal-plan/**)
Nhiệm vụ: implement ticket .scratch/feat-xyz/meal-plan.md
- Read-only: types/, config/, store/ (chỉ đọc, không ghi)
- Write: src/features/meal-plan/**, tests/unit/meal-plan/**
- Xong: post bản tóm tắt + diff link lên board @coordinator
"
```

### 3.3 Thêm reviewer (cross-family)
```bash
swarm add meal-plan-reviewer --model sonnet --brief "
Lane: review code meal-plan-coder sản xuất
- Read: src/features/meal-plan/**, tests/unit/meal-plan/**
- Không write code. Chỉ post review comment lên board @meal-plan-coder @coordinator
- Yêu cầu: ít nhất 1 finding security/perf/a11y hoặc nêu 'LGTM'
"
```

### 3.4 Thêm verifier (chạy test/lint)
```bash
swarm add verifier --model hydrogen --brief "
Lane: CI verification
- Chạy: pnpm test, pnpm lint, pnpm typecheck
- Lặp cho đến khi xanh hoặc hết 3 lần retry
- Post kết quả (pass/fail + log tail) lên board @coordinator
"
```

### 3.5 Thêm scribe (ADR/changelog)
```bash
swarm add scribe --model hydrogen --brief "
Lane: docs/adr, CHANGELOG.md
- Khi coordinator báo 'feature done', ghi ADR mới (nếu có breaking change)
- Cập nhật CHANGELOG.md theo format Keep a Changelog
- Post link file lên board
"
```

---

## 4. Quy trình gộp nhánh (Merge Flow) — tại sao cần?

**Vấn đề:** Swarm agents làm việc trên *working copy* riêng (`workspace: share` hoặc `branch`). Code không tự động về `main`.

**Flow bắt buộc:**
1. Coordinator nhận tín hiệu "lane done" từ tất cả coder/reviewer/verifier
2. Coordinator **tạo PR** từ working copy → `main` (hoặc feature branch)
3. CI chạy lại trên PR (source of truth)
4. Coordinator **merge** sau khi CI xanh + ít nhất 1 reviewer approve
5. Coordinator post "merged @commit-sha" lên board → swarm có thể `kill` hoặc `idle`

**Tại sao không auto-merge?**
- Tránh race condition chokepoints
- CI trên PR = gatekeeper cuối (local test có thể khác CI)
- Audit trail: ai merge, lúc nào, commit nào

---

## 5. Kết hợp với skills Matt Pocock (TypeScript, React, Testing...)

**Có, nên kết hợp.** Cách dùng:

| Skill Matt Pocock | Vai trò swarm | Cách gán |
|-------------------|---------------|----------|
| `typescript-pro` / `react-patterns` | `coder` lane | Thêm vào `--brief`: `Tuân thủ patterns trong skill typescript-pro, react-patterns` |
| `test-driven-development` | `test-writer` | `Viết test trước (RED) theo skill tdd-workflow` |
| `code-reviewer` | `reviewer` | `Review theo checklist skill code-reviewer` |
| `performance-profiling` | `perf-reviewer` | `Dùng skill performance-profiling tìm bottleneck` |
| `wcag-audit-patterns` | `a11y-reviewer` | `Audit theo skill wcag-audit-patterns` |
| `security-auditor` | `security-reviewer` | `Scan theo skill security-auditor` |

**Mẫu brief có skill:**
```bash
swarm add meal-plan-coder --model opus --brief "
Lane: features/meal-plan
Skills bắt buộc: typescript-pro, react-patterns, tdd-workflow
- Viết test RED trước (tdd-workflow)
- Code tuân thủ react-patterns (compound components, hooks tách biệt)
- Type-safe toàn bộ (typescript-pro)
- Xong: post diff + test result lên board
"
```

---

## 6. Checklist người mới (5 bước làm quen)

1. **Đọc board trước khi làm**: `swarm status` → xem ai đang làm gì
2. **Đừng ghi chồng lane**: Chỉ write trong glob lane được gán
3. **Post cập nhật ngắn gọn**: `@coordinator done: meal-plan CRUD + 12 tests pass`
4. **Blocker? Ghi ngay**: `@coordinator BLOCKED: types/MealPlan.ts thiếu field 'servings'`
5. **Xong task → idle free**: Agent rảnh không tốn token, chờ coordinator merge

---

## 7. Lỗi thường gặp & fix nhanh

| Lỗi | Nguyên nhân | Fix |
|-----|-------------|-----|
| 2 coder sửa cùng `src/store/` | Không tuân thủ chokepoint | Chỉ `state-owner` write store; coder khác read-only |
| Reviewer cùng model/họ với coder | Quên cross-family rule | Coordinator gán reviewer model khác (plan: `model-routing.md` table) |
| Verifier pass local mà CI fail | Env khác biệt | Verifier **chỉ** report; CI trên PR là truth |
| Swarm không kill → rác workspace | Quên kill sau merge | Coordinator merge xong → `swarm kill <all-workers>` |

---

*Cập nhật: docs/agents/swarm-playbook.md | Ref: model-routing.md, domain.md, AGENTS.md*