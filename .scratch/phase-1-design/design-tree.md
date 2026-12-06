# Cây Quyết Định Thiết Kế Phase 1 (`grill-with-docs`)

> Phiên thiết kế chạy ở chế độ `/goal` nên agent tự chốt theo khuyến nghị; user đổi quyết định nào thì sửa dòng `Trạng thái` và cập nhật spec/ticket liên quan trước khi implement.

---

### Q1 — Phạm vi Phase 1 còn lại

Xác định các hạng mục cần triển khai để hoàn tất Phase 1 theo lộ trình trong `docs/IMPLEMENTATION_PLAN.md`.

➡️ Chốt: Chia thành 5 mảng: **(P0) Tối ưu hiệu năng PWA trên điện thoại**, **(A) Sao lưu & Khôi phục JSON**, **(B) Món của tôi (custom foods)**, **(C) Video hướng dẫn nấu**, **(D) Chuyển kho lưu trữ sang IndexedDB**. Hạng mục "Hoàn thiện UI Nhật ký / Tìm kiếm / Cài đặt mục tiêu" đã có sẵn (Dashboard, ProfileSheet, MetricsHistory) nên được coi là ngoài phạm vi đợt này và không lập ticket.

Lý do: Xử lý dứt điểm tình trạng lag hiện tại trên điện thoại trước khi bổ sung thêm tính năng mới, đồng thời tập trung đúng phần còn thiếu trong codebase.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q2 — Thứ tự triển khai 5 mảng

Chọn trình tự làm việc giữa P0, A, B, C, D.

➡️ Chốt: Thực hiện theo thứ tự **P0 → A → B → C → D** (trong đó 2 ticket đầu của P0 chạy ngay ở **Đợt 0**; phần đầu của C là xem video hướng dẫn có thể làm song song với A).

Lý do: Giải quyết nghẽn ảnh, bundle và render trên điện thoại ngay từ đầu giúp mọi tính năng sau đó được phát triển và kiểm thử trên nền tảng mượt mà; A nhỏ gọn giúp bảo vệ dữ liệu trước khi đổi schema/kho; B cần A để kiểm round-trip; C phần 2 gắn vào form của B; D có rủi ro cao nhất và độc lập nên làm sau cùng.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q3 — Định dạng bản sao lưu JSON

Cấu trúc file và metadata của **Bản sao lưu**.

➡️ Chốt: Một file JSON đặt tên `mealpilot-backup-YYYY-MM-DD.json` với envelope:
- `app`: `"mealpilot"`
- `backupVersion`: `1`
- `exportedAt`: chuỗi thời gian ISO
- `state`: toàn bộ document trạng thái đã lưu (bao gồm cả `gasUrl` vì là dữ liệu của chính người dùng)

Không mã hóa và không nén file.

Lý do: Dễ đọc, dễ kiểm tra khi có sự cố, khớp dữ liệu local-first của người dùng.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q4 — Hành vi khôi phục

Xử lý khi người dùng nhập lại **Bản sao lưu** vào ứng dụng.

➡️ Chốt: **Khôi phục** thay thế toàn bộ trạng thái hiện tại (không merge), luôn hiển thị hộp thoại xác nhận trước khi ghi đè. Dữ liệu file được kiểm tra `app`, `backupVersion` và xác thực qua cùng schema Zod của trạng thái. File sai (JSON hỏng, sai `app`, sai schema) hiển thị toast lỗi và giữ nguyên dữ liệu hiện tại; nếu `backupVersion` lớn hơn phiên bản ứng dụng hỗ trợ thì từ chối với thông báo `"Bản sao lưu từ phiên bản mới hơn"`.

Lý do: Tránh xung đột merge phức tạp và ngăn hỏng trạng thái ứng dụng khi nhập file không hợp lệ.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q5 — Vị trí giao diện cho tính năng mới

Đặt điểm truy cập cho Sao lưu & Khôi phục và Món ăn của tôi ở đâu trong ứng dụng.

➡️ Chốt: Tại tab **Tài khoản**, nhóm **Cài đặt & Đồng bộ**, thêm 2 mục điều hướng tới 2 trang con mới: **"Sao lưu & Khôi phục"** và **"Món ăn của tôi"**.

Lý do: Giữ BottomDock 4 tab hiện tại gọn gàng, đặt đúng nhóm cài đặt dữ liệu cá nhân.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q6 — Cách xuất và nhập file trên PWA

Cơ chế tải file ra và đọc file vào trên cả iOS PWA và trình duyệt desktop.

➡️ Chốt: Xuất file ưu tiên Web Share API với file (`navigator.canShare({ files })`, tối ưu cho iOS PWA); nếu trình duyệt không hỗ trợ thì fallback tải xuống qua link blob. Nhập file dùng input chọn file `.json`.

Lý do: Hoạt động ổn định trên cả iOS Safari/PWA lẫn desktop browser mà không cần thư viện ngoài.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q7 — Nơi lưu trữ Món của tôi

Lưu danh sách **Món của tôi** ở đâu và xử lý tương thích schema thế nào.

➡️ Chốt: Lưu chung trong cùng document trạng thái ở trường mới `customFoods` (mặc định `[]` thông qua `.optional().default([])`), **không tăng `SCHEMA_VERSION`** để đảm bảo tương thích ngược với dữ liệu đã lưu trước đó.

Lý do: Một nguồn sự thật duy nhất giúp **Bản sao lưu** tự động bao gồm luôn **Món của tôi** mà không phải đồng bộ nhiều kho.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q8 — Các trường dữ liệu của Món của tôi

Định nghĩa thông tin đầu vào, ràng buộc và giới hạn của **Món của tôi**.

➡️ Chốt: Gồm các trường tương đương **Món ăn**: tên món (≤ 80 ký tự), ≥ 1 **Bữa**, **Phong cách nấu** (tuỳ chọn), cờ món khô cho bữa trưa, calo (50–2000), đạm / tinh bột / chất béo (≥ 0), ghi chú chế biến, và link **Video hướng dẫn** (tuỳ chọn). Tự gắn nguồn tạo riêng với id tiền tố `custom_`. Danh sách **Nguyên liệu** (0..n) được nhập ở form mở rộng riêng. Không hỗ trợ ảnh món (theo ADR 0003) và không khóa sau **Quyền Pro**.

Lý do: Đủ thông tin để tham gia thuật toán **Thực đơn tuần** và **Mục đi chợ** mà vẫn giữ UI nhập liệu nhẹ nhàng.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q9 — Hành vi của Món của tôi trong Thực đơn

Cách **Món của tôi** tương tác với **Kho món**, ẩn món, sửa và xóa.

➡️ Chốt: **Kho món** là tập hợp kho mặc định cộng với **Món của tôi**, dùng chung cho cả sinh **Thực đơn tuần** và **Đổi món**; thao tác ẩn món áp dụng bình thường như món mặc định. Khi xóa **Món của tôi**, các **Bữa đã lên** hiện tại vẫn giữ nguyên bản chụp đã sinh (không làm vỡ thực đơn đang ăn), món đó sẽ không được chọn lại ở các lần sau và id của nó được dọn khỏi danh sách món ẩn. Khi sửa **Món của tôi**, thay đổi chỉ áp dụng cho các lần sinh hoặc **Đổi món** tiếp theo.

Lý do: Bảo toàn nhật ký/thực đơn tuần đang theo dõi của người dùng, tránh tự động xáo trộn bữa ăn hiện tại.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q10 — Video hướng dẫn nấu ăn

Cách hiển thị và phát **Video hướng dẫn** trong trang chi tiết **Bữa đã lên**.

➡️ Chốt: Nếu món có link YouTube hợp lệ, hiển thị nút **"Xem video hướng dẫn"** để mở modal phát nhúng qua `youtube-nocookie.com/embed/<id>` (`playsinline`, tỉ lệ 16:9); iframe chỉ mount khi mở modal và unmount khi đóng để dừng phát ngay và không gây lag. Nếu món chưa có link, hiển thị nút **"Tìm video trên YouTube"** mở trang tìm kiếm YouTube (`<tên món> cách làm`) ở tab mới. Không tự bịa video ID cho 24 món mặc định. Khi thiết bị offline, hiển thị thông báo cần kết nối mạng thay vì khung iframe trắng. Parser chấp nhận 4 dạng link: `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `youtube.com/embed/`.

Lý do: Đáp ứng nhu cầu xem hướng dẫn trực quan mà không làm nặng bundle hay vi phạm dữ liệu chưa kiểm chứng.

Trạng thái: đã thay thế bởi Q17–Q21 (chuyển sang Liên kết công thức Bookmark & chuẩn hóa Macro 21 món)

---

### Q11 — Chuyển kho lưu trữ sang IndexedDB

Chọn công nghệ và chiến lược chuyển đổi từ `localStorage` sang IndexedDB.

➡️ Chốt: Lưu toàn bộ document trạng thái vào IndexedDB dưới dạng một key/document duy nhất thông qua thư viện nhẹ `idb-keyval` (**không dùng Dexie.js** như ghi chú ban đầu trong kế hoạch cũ). Tầng lưu trữ chuyển sang bất đồng bộ; ứng dụng chờ hydrate xong mới render giao diện chính (hiển thị màn chờ ngắn). Lần chạy đầu tự động migrate dữ liệu từ `localStorage` sang IndexedDB và giữ bản `localStorage` làm dự phòng thêm một phiên bản; nếu IndexedDB không khả dụng (ví dụ chế độ ẩn danh bị chặn) thì fallback an toàn về `localStorage`. Gọi `navigator.storage.persist()` nếu trình duyệt hỗ trợ.

Lý do: Mô hình dữ liệu của MealPilot là một document nhỏ không cần truy vấn chỉ mục phức tạp; `idb-keyval` gọn hơn nhiều so với Dexie (~25KB) và giao diện bất đồng bộ đồng nhất với adapter Expo (MMKV/Async) sau này.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q12 — Các seam kiểm thử (Testing Seams)

Xác định ranh giới kiểm thử xuyên suốt Phase 1 theo chuẩn TDD.

➡️ Chốt: Kiểm thử tại 3 seam chính:
1. Các hàm thuần trong lõi và tầng lưu trữ (tạo/đọc **Bản sao lưu**, kiểm tra hợp lệ **Món của tôi**, gộp **Kho món**, tách YouTube video ID).
2. Các action của store ứng dụng (theo mẫu test metrics hiện có).
3. Một bài test tích hợp UI cho mỗi luồng màn hình mới (theo mẫu test tích hợp App hiện có, stub `matchMedia`, `scrollTo`, `ResizeObserver`).

Lý do: Test qua giao diện công khai ở mức cao, ít phụ thuộc chi tiết cài đặt bên trong.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q13 — Tối ưu tải và giải mã ảnh món ăn trên điện thoại

Xử lý 22 ảnh PNG `1024x1024` (~2.08 MB/ảnh, tổng ~45.67 MB) đang gây nghẽn mạng, giải mã CPU và tràn RAM/GPU texture khi hiển thị thumbnail `52x52px` / `68x68px`.

➡️ Chốt: Chuyển toàn bộ bộ ảnh món ăn tĩnh sang định dạng **WebP** với 2 độ phân giải: `160x160` (cho thumbnail 52–68px trên màn hình Retina) và `640x640` (cho khung phóng to), cung cấp qua `srcset`/`sizes` kèm `width`, `height`, `decoding="async"`. Ảnh "Bữa tiếp theo" nằm ngay màn hình đầu tiên (above-the-fold) ở tab Hôm nay dùng `loading="eager"` (không lazy-load phần tử LCP), còn các ảnh danh sách bên dưới dùng `loading="lazy"` (không gắn `fetchpriority="low"` thừa). Bổ sung Workbox runtime cache `CacheFirst` có giới hạn số lượng và thời hạn cho ảnh món ăn.

Lý do: Giảm >90% dung lượng ảnh truyền tải và bộ nhớ giải mã bitmap trên điện thoại, tuân thủ chuẩn **Modern Web Guidance** cho LCP và ảnh responsive.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q14 — Thu gọn bundle JS/Font khởi động và tách chunk trang con

Giảm thời gian tải, parse và thực thi JS khi mở PWA lần đầu trên điện thoại (hiện tại bundle chính 885 KB, tổng JS 1.38 MB, kèm 539 KB font icon không dùng).

➡️ Chốt: Chuyển phần khởi tạo JS của Framework7 từ `lite-bundle` (kéo theo Swiper, Calendar, Picker, PhotoBrowser, TextEditor...) sang lõi `lite` kèm đăng ký tường minh đúng các thành phần thực dùng (vẫn giữ nguyên stylesheet hệ thống theo `AGENTS.md`). Gỡ bỏ import stylesheet font `framework7-icons` không sử dụng (toàn bộ UI dùng SVG nội bộ). Tách `React.lazy` + `Suspense` cho các trang con điều hướng sâu (Lịch sử chỉ số, Chi tiết bữa ăn, Đồng bộ Sheet) và chuẩn hóa cấu hình chia vendor chunk.

Lý do: Cắt giảm mạnh dung lượng JS phải parse lúc khởi động mà không làm thay đổi giao diện iOS Bento hay phá vỡ quy chuẩn stylesheet của Framework7.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q15 — Tối ưu độ trễ tương tác (INP), chuyển tab và cuộn 60fps

Xử lý hiện tượng khựng khi chạm tích bữa ăn/mua sắm, giật khi chuyển 4 tab và tụt khung hình khi cuộn trên màn hình nhỏ.

➡️ Chốt:
- Ngăn các tab đang ẩn tính toán lại dữ liệu dẫn xuất nặng và re-render toàn bộ cây giao diện khi người dùng thao tác ở tab đang mở.
- Loại bỏ việc chạy lại animation stagger `hidden <-> visible` trên toàn bộ thẻ mỗi lần chuyển giữa 4 tab chính.
- Chuyển animation thanh tiến độ và ngăn đóng/mở từ `width`/`height` sang thuộc tính GPU compositor (`transform: scaleX`, `opacity`) và tôn trọng `prefers-reduced-motion`.
- Áp dụng CSS `content-visibility: auto` kèm `contain-intrinsic-size` (và fallback `@supports not (content-visibility: auto)` dùng `contain: layout style paint`) cho các khối danh sách nằm dưới màn hình đầu tiên (như các nhóm danh mục ở tab Mua sắm; tuyệt đối không áp cho phần tử above-the-fold), đồng thời tiết chế `backdrop-filter` chồng lớp trên viewport di động.
- Nhường luồng chính (`scheduler.yield()` fallback `setTimeout`) trước khi tuần tự hóa và ghi trạng thái đồng bộ để thao tác chạm phản hồi ngay (giảm INP).

Lý do: Giảm thiểu Layout/Paint thrashing, tránh chặn main thread khi chạm và giữ tốc độ cuộn ổn định 60fps trên thiết bị di động tầm trung.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q16 — Ngưỡng kích hoạt điều tra rò rỉ bộ nhớ (`memory-leak-debugging`)

Quy định khi nào sử dụng quy trình chụp và so sánh heap snapshot bằng Chrome DevTools MCP.

➡️ Chốt: Không chạy điều tra heap snapshot mù quáng khi quét tĩnh mã nguồn đã xác nhận 0 listener/observer/timer rò rỉ (`setTimeout` và `URL.createObjectURL` đều dọn dẹp đúng). Chỉ kích hoạt quy trình `memory-leak-debugging` (chụp & so sánh 3 mốc heap snapshot Baseline → lặp 10 chu kỳ chuyển tab hoặc mở/đóng Sheet & Modal → Revert với bộ lọc `objectsRetainedByDetachedDomNodes` và `objectsRetainedByEventHandlers`) nếu sau khi tối ưu ảnh và render mà bộ nhớ vẫn tăng tuyến tính không thu hồi, hoặc khi kiểm tra đóng/mở lặp lại Modal Video hướng dẫn.

Lý do: Tránh lãng phí công sức vào heap snapshot khi thủ phạm thực tế là ảnh PNG quá khổ và re-render đồng loạt, đồng thời vẫn có hàng rào kiểm chứng chặt chẽ nếu xuất hiện dấu hiệu leak thực sự.

Trạng thái: tự chốt — chờ user xác nhận

---

### Q17 — Nguồn dữ liệu 21 món chuẩn hóa & 21 đường dẫn Facebook Reel

Xác định nguồn dữ liệu chuẩn cho bộ món ăn mặc định và bộ đường dẫn công thức gốc.

➡️ Chốt: Lưu bộ dữ liệu chuẩn của 21 món (7 Sáng, 7 Trưa, 7 Tối) kèm bảng nguyên liệu và 21 đường dẫn Facebook Reel (`https://www.facebook.com/reel/...`) trích xuất từ `Trang tính1.html` vào `.scratch/recipe-bookmarks-and-macros/reference-21-dishes.md` làm nguồn tham chiếu cố định trong Git.

Trạng thái: đã chốt cùng user

---

### Q18 — Chuyển từ YouTube Modal/Search sang Liên kết công thức (Bookmark) đa nền tảng

Thay thế hành vi phát video YouTube nhúng và tìm kiếm YouTube khi thiếu link.

➡️ Chốt: Chuyển sang khái niệm **Liên kết công thức (Recipe Bookmark)** chấp nhận mọi URL `http://` hoặc `https://` hợp lệ (Facebook Reel, TikTok, YouTube, website...). Trên trang Chi tiết món ăn, khi có link thì hiển thị nút **"Xem video / công thức gốc"** mở thẳng ở tab/ứng dụng ngoài (`target="_blank"`); khi không có link thì ẩn hoàn toàn mục này và bỏ hẳn nút tìm kiếm YouTube.

Trạng thái: đã chốt cùng user

---

### Q19 — Cấu trúc Kho món mặc định (21 món Sáng/Trưa/Tối + 3 món Bữa xế nhẹ + 3 món giữ bản gốc chưa gồm cơm)

Sắp xếp lại **Kho món** mặc định để khớp bảng 21 món chuẩn hóa mà vẫn vận hành được thực đơn 4 bữa/ngày.

➡️ Chốt: Thay toàn bộ món Sáng / Trưa / Tối cũ bằng đúng 21 món chuẩn hóa (gắn sẵn 21 link Facebook Reel), giữ lại 3 món Bữa xế nhẹ hiện có (`Khoai lang + Sữa chua`, `Chuối + Trứng luộc`, `Sữa chua + Bắp Mỹ`), và giữ nguyên thông số gốc chưa gồm cơm (`310 / 339 / 336 kcal`) cho 3 món `Nấm Bò Nước Tương`, `Ức Gà Đậu Hũ Sốt Cà`, `Canh TomYum Chua Cay` kèm gợi ý ăn thêm cơm trong phần cách chế biến.

Trạng thái: đã chốt cùng user

---

### Q20 — Giữ cố định 1 khẩu phần chuẩn & hiển thị Macro chính xác tới 1 chữ số thập phân kèm từng Nguyên liệu

Xử lý sai lệch macro do nhân tỷ lệ `targetCalories / 1750` và làm tròn số nguyên.

➡️ Chốt: Giữ cố định định lượng và chỉ số dinh dưỡng của **1 khẩu phần chuẩn** theo bảng 21 món (xem ADR 0005), hỗ trợ hiển thị tới 1 chữ số thập phân cho Đạm/Tinh bột/Chất béo và hiển thị đầy đủ ước lượng khẩu phần, khối lượng và `Kcal / P / C / F` của từng **Nguyên liệu** trên trang Chi tiết món ăn.

Trạng thái: đã chốt cùng user

---

### Q21 — Ô nhập Liên kết công thức & tổng Macro thập phân cho Món của tôi + chiến lược Thumbnail

Xác định trải nghiệm thêm **Món của tôi** và ảnh đại diện cho 11 món mới.

➡️ Chốt: Biểu mẫu **Món của tôi** có ô tuỳ chọn **"Link video / công thức"** kiểu bookmark (nhận mọi URL `http(s)://` hợp lệ) và cho nhập nhanh tổng `Calo / Đạm / Tinh bột / Chất béo` (hỗ trợ số thập phân) mà không bắt buộc khai báo macro lẻ từng nguyên liệu. Tái sử dụng bộ ảnh `.webp` sẵn có cho 10 món chính + 2 món xế khớp tên và để 11 món mới hiển thị khung biểu tượng mặc định (`MealThumbnail` placeholder).

Trạng thái: đã chốt cùng user
