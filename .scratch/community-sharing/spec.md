# Đặc tả: Chia sẻ Món cộng đồng và Nguyên liệu cộng đồng

**Status:** ready-for-agent

## Problem Statement

Hiện tại, mọi **Món của tôi** và **Nguyên liệu** do người dùng tự tạo đều nằm cô lập trong từng **Tài khoản người dùng** hoặc thiết bị. Người dùng có công thức ngon hoặc nguyên liệu địa phương chuẩn xác không thể chia sẻ cho người khác dùng lại, khiến cộng đồng phải nhập tay lặp lại từ đầu. Tuy nhiên, nếu chia sẻ theo kiểu mạng xã hội (feed, like, comment) hoặc sao chép toàn bộ dữ liệu vào tài khoản của từng người nhận thì sẽ phá vỡ giới hạn chi phí hạ tầng, làm phình cơ sở dữ liệu khi lượng người dùng tăng, và có nguy cơ làm sai lệch số liệu dinh dưỡng trong **Thực đơn tuần** của người khác khi tác giả chỉnh sửa hoặc xóa món.

## Solution

Xây dựng kho dùng chung cho **Món cộng đồng** và **Nguyên liệu cộng đồng** với hai lớp tách biệt:

- **Người đóng góp** chủ động bật ô tích *"Chia sẻ cho cộng đồng"* (mặc định tắt) khi thêm mới hoặc chỉnh sửa **Món ăn** / **Nguyên liệu**. Món/nguyên liệu được hiển thị kèm dấu vết rất nhỏ (avatar tròn ~16px + tên hiển thị từ **Hồ sơ công khai**, tuyệt đối không lộ email) để phân biệt rõ với bộ mặc định.
- **Người nhận** duyệt mục *"Cộng đồng"* riêng biệt trong **Kho món** và **Kho nguyên liệu**, tìm kiếm theo tên và thêm về kho cá nhân. Hệ thống lưu **tham chiếu cố định phiên bản** (`communityId` + `pinnedVersion` + ảnh chụp tác giả) thay vì nhân bản dữ liệu trên cloud, giữ nguyên bản đầy đủ cục bộ để dùng offline. Khi tác giả cập nhật, người nhận thấy đèn *"Có bản cập nhật"* để chủ động đối chiếu và cập nhật (hoặc tách thành **Bản tách nhánh** khi tự sửa).

## User Stories

1. Là **Tài khoản người dùng** đã đăng nhập, tôi muốn thấy ô tích *"Chia sẻ cho cộng đồng"* (mặc định tắt) khi thêm mới hoặc sửa **Món của tôi**, để tự quyết định món nào giữ riêng tư và món nào chia sẻ.
2. Là **Tài khoản người dùng** đã đăng nhập, tôi muốn bật hoặc tắt lại ô tích chia sẻ bất cứ lúc nào khi sửa món, để kiểm soát quyền hiển thị công khai.
3. Là người dùng đang ở **Chế độ Khách**, tôi muốn ô tích chia sẻ bị ẩn hoặc vô hiệu hóa kèm gợi ý đăng nhập, để hiểu rằng cần có tài khoản mới chia sẻ được lên cộng đồng.
4. Là **Tài khoản người dùng** đăng nhập bằng Email chưa có tên hiển thị, tôi muốn được nhắc nhập *"Tên hiển thị cộng đồng"* ngay ở lần chia sẻ đầu tiên, để không bị từ chối chia sẻ hoặc lộ email.
5. Là **Tài khoản người dùng** đăng nhập bằng Google, tôi muốn **Hồ sơ công khai** tự lấy sẵn tên hiển thị và ảnh đại diện từ tài khoản Google (nhưng không bao giờ lấy email), để chia sẻ ngay không cần nhập lại.
6. Là **Người đóng góp**, tôi muốn thấy dòng nhỏ gồm avatar tròn ~16px (hoặc chữ cái đầu nếu chưa có ảnh) và tên hiển thị trên món/nguyên liệu mình chia sẻ, để người khác nhận ra nguồn đóng góp mà không làm rối giao diện.
7. Là **Người đóng góp** chia sẻ một **Món ăn** có chứa **Nguyên liệu** tự tạo đang ở trạng thái riêng tư, tôi muốn hệ thống tự động nhúng bản sao các nguyên liệu đó vào gói món chia sẻ, để người khác thêm về dùng được ngay mà nguyên liệu gốc của tôi vẫn riêng tư.
8. Là **Người đóng góp**, tôi muốn hệ thống kiểm tra điều kiện tối thiểu trước khi đăng (món có tên, ít nhất 1 nguyên liệu, tổng calo > 0; nguyên liệu không quá 900 kcal/100g; ảnh không bắt buộc), để tránh đăng nhầm dữ liệu rỗng hoặc vô lý.
9. Là **Người đóng góp**, tôi muốn mỗi lần tôi lưu thay đổi trên món đang chia sẻ thì bản trên Cộng đồng tự động tạo phiên bản mới cập nhật theo, để người thêm sau nhận được công thức mới nhất.
10. Là **Người đóng góp**, tôi muốn khi tôi tắt chia sẻ hoặc xóa món khỏi kho cá nhân thì món biến mất khỏi mục Cộng đồng ngay lập tức, nhưng những người đã thêm trước đó không bị mất món khỏi thực đơn của họ.
11. Là **Người đóng góp**, tôi muốn thấy món của chính mình trong mục Cộng đồng với nhãn nhỏ *"Của bạn"* thay cho nút thêm, để dễ nhận biết.
12. Là **Người đóng góp** đang offline, tôi muốn việc bật/tắt chia sẻ vẫn lưu được trên máy và tự động đồng bộ lên Cộng đồng khi có mạng trở lại, để không bị gián đoạn thao tác.
13. Là người dùng ở bất kỳ **Gói dịch vụ** nào (Cơ bản, Dùng thử, Early Bird, Pro), tôi muốn việc chia sẻ và thêm **Món cộng đồng** / **Nguyên liệu cộng đồng** hoàn toàn miễn phí, để ai cũng đóng góp và sử dụng được.
14. Là người dùng, tôi muốn **Món cộng đồng** nằm ở mục *"Cộng đồng"* riêng trong **Kho món**, không tự trộn vào **Kho món** cá nhân hay bộ sinh thực đơn tự động, để thực đơn của tôi không bị chen món lạ.
15. Là người dùng duyệt mục Cộng đồng, tôi muốn tìm kiếm theo tên (hỗ trợ bỏ dấu tiếng Việt) và xem danh sách sắp xếp theo *"Mới nhất"*, để nhanh chóng tìm thấy món cần dùng.
16. Là người dùng duyệt mục Cộng đồng, tôi muốn mỗi thẻ món chỉ hiện ảnh, tên, calo/macro và dòng nhỏ *"bởi <tên>"* (không có lượt thích, bình luận, số lượt thêm hay bảng xếp hạng), để giữ giao diện gọn và tập trung vào dinh dưỡng.
17. Là người dùng, tôi muốn bấm *"Thêm vào Kho món"* trên một **Món cộng đồng**, để món đó tham gia vào **Kho món** cá nhân và dùng được trong **Thực đơn tuần** cũng như bộ sinh thực đơn tự động.
18. Là người dùng đã thêm một **Món cộng đồng**, tôi muốn nút trên mục Cộng đồng đổi thành *"Đã có trong kho"* và không cho thêm trùng lần hai, để tránh trùng lặp trong **Kho món**.
19. Là người dùng, tôi muốn vẫn thêm được **Món cộng đồng** dù trùng tên với món trong bộ mặc định, vì công thức và định lượng có thể khác nhau.
20. Là người dùng đã thêm **Món cộng đồng**, tôi muốn món đó trong **Kho món** vẫn giữ dòng nhỏ *"bởi <tên tác giả>"* để phân biệt với món mặc định và **Món của tôi**.
21. Là người dùng đã thêm **Món cộng đồng**, tôi muốn dùng được món đó bình thường khi offline và tự động tải lại đúng phiên bản đã ghim khi đăng nhập trên thiết bị mới.
22. Là người dùng đang offline khi mở mục Cộng đồng, tôi muốn thấy trạng thái trống với lời nhắn thân thiện (không nhắc thuật ngữ kỹ thuật), để biết cần kết nối mạng để duyệt kho chung.
23. Là người dùng đã thêm **Món cộng đồng**, tôi muốn thấy một chấm nhỏ kèm chữ *"Có bản cập nhật"* khi tác giả vừa lưu phiên bản mới hơn, để biết công thức gốc đã thay đổi.
24. Là người dùng bấm vào *"Có bản cập nhật"*, tôi muốn xem nhanh sự thay đổi calo/macro (cũ → mới) và chọn *"Cập nhật"* hoặc *"Giữ bản hiện tại"*, để chủ động quyết định.
25. Là người dùng chọn *"Cập nhật"*, tôi muốn các **Bữa đã lên** chưa ăn trong **Thực đơn tuần** dùng món này được tính lại theo bản mới, còn các bữa đã ăn giữ nguyên.
26. Là người dùng tự chỉnh sửa một **Món cộng đồng** đã thêm, tôi muốn món đó được tách thành **Bản tách nhánh** của riêng tôi, giữ dòng *"dựa trên món của <tên tác giả>"* và ngừng hiện đèn báo cập nhật.
27. Là người dùng có **Món cộng đồng** mà tác giả đã tắt chia sẻ hoặc xóa, tôi muốn món vẫn ở lại trong **Kho món** của tôi kèm nhãn nhỏ *"Tác giả đã gỡ"* và không báo cập nhật nữa.
28. Là **Người đóng góp** cập nhật tên hiển thị hoặc ảnh đại diện trong **Hồ sơ công khai**, tôi muốn các món đang chia sẻ trên mục Cộng đồng tự động hiển thị thông tin mới, trong khi bản đã ghim trên máy người khác giữ nguyên ảnh chụp tại thời điểm họ thêm.
29. Là **Người đóng góp** đăng món có **Ảnh món ăn tùy chỉnh**, tôi muốn ảnh được sao chép sang vùng ảnh công khai để người khác duyệt và thêm về đều thấy được ảnh, trong khi ảnh riêng tư của tôi không bị lộ.
30. Là người dùng ở **Tab Mua sắm → Kho nguyên liệu**, tôi muốn có đầy đủ tính năng chia sẻ, duyệt mục Cộng đồng, thêm về kho, đèn *"Có bản cập nhật"*, **Bản tách nhánh** và *"Tác giả đã gỡ"* đối xứng cho **Nguyên liệu cộng đồng**.
31. Là người dùng tạo **Món ăn** mới, tôi muốn ô chọn nguyên liệu chỉ hiển thị các **Nguyên liệu** đã có trong **Kho nguyên liệu** của tôi, để giữ danh sách gọn và nhất quán nguồn sự thật.
32. Là người dùng thấy **Món cộng đồng** hoặc **Nguyên liệu cộng đồng** có nội dung xấu hoặc sai lệch nghiêm trọng, tôi muốn bấm nút *"Báo cáo"* (mỗi tài khoản chỉ báo cáo 1 lần cho 1 mục), để đóng góp giữ sạch kho chung.
33. Là người dùng, tôi muốn món/nguyên liệu bị từ 3 tài khoản khác nhau báo cáo sẽ tự động ẩn khỏi mục Cộng đồng, nhưng không làm mất món khỏi **Kho món** của những người đã thêm trước đó.
34. Là người dùng có món bị ẩn do báo cáo, nếu quản trị viên xác nhận vi phạm trên dashboard, món đó sẽ chuyển sang trạng thái *"Tác giả đã gỡ"* đối với những người đã thêm.
35. Là người dùng đọc giao diện ứng dụng, tôi muốn mọi nhãn và thông báo hoàn toàn bằng ngôn ngữ tự nhiên (không xuất hiện các từ như Supabase, bucket, JSON, phiên bản, IndexedDB).

## Implementation Decisions

- **Module logic thuần `community-catalog` (không phụ thuộc DOM/Framework7):**
  - Dựng gói chia sẻ từ **Món ăn** (nhúng bản sao các **Nguyên liệu** thành phần) hoặc **Nguyên liệu**.
  - Kiểm tra điều kiện hợp lệ trước khi chia sẻ (Q14: tên, >= 1 nguyên liệu, tổng calo > 0; nguyên liệu <= 900 kcal/100g).
  - Xác định trạng thái tham chiếu của món/nguyên liệu đã thêm: `latest | update-available | forked | removed`.
  - Xử lý tách nhánh (**Bản tách nhánh**) khi người dùng sửa bản đang tham chiếu, và gộp món tham chiếu vào **Kho món** để bộ sinh thực đơn sử dụng bình thường.
  - Dùng lại hàm chuẩn hóa tìm kiếm tiếng Việt (`normalizeVietnameseSearchText`) hiện có.
- **Cổng `CommunityCatalogAdapter`:**
  - Định nghĩa interface thuần trong core (tương tự `CloudSyncAdapter`), gồm các thao tác: đăng/cập nhật/lưu trữ ẩn món và nguyên liệu, duyệt và tìm kiếm, lấy chi tiết một phiên bản cụ thể, lấy số phiên bản mới nhất theo danh sách ID, gửi báo cáo, đọc/ghi **Hồ sơ công khai**, và sao chép ảnh sang vùng công khai.
- **Adapter Supabase & Migration SQL:**
  - Adapter nhận Supabase client (hỗ trợ inject client giả khi test).
  - Migration tạo các bảng:
    - `public_profiles(user_id, display_name, avatar_url)`
    - `community_foods` & `community_ingredients(id, owner_id, status: active | archived | hidden | removed, latest_version, created_at, updated_at)`
    - `community_food_versions` & `community_ingredient_versions(community_id, version, payload jsonb, created_at)` theo cơ chế chỉ ghi thêm (`append-only`).
    - `community_reports(target_type, target_id, reporter_id, reason, created_at)` với ràng buộc unique `(target_type, target_id, reporter_id)` và trigger tự động chuyển `status` sang `hidden` khi đạt 3 báo cáo.
    - RLS: người dùng đã xác thực được đọc; truy vấn duyệt chỉ lọc `status = 'active'`; truy vấn lấy phiên bản theo ID đọc được mọi trạng thái để người đã thêm vẫn tải lại được trên thiết bị mới; chỉ `owner_id` mới được ghi/cập nhật/lưu trữ ẩn.
    - Bucket Storage công khai `community-images` tách biệt hoàn toàn với bucket `meal-images`.
- **Lưu trữ cục bộ & Đồng bộ đám mây:**
  - Trong state đồng bộ đám mây (`user_app_states`), chỉ lưu danh sách tham chiếu `{ communityId, pinnedVersion, contributorName, contributorAvatarUrl, forked, removed }` — không lưu payload đầy đủ của món cộng đồng lên cloud snapshot.
  - Payload đầy đủ của phiên bản đã ghim được lưu cục bộ trên máy để dùng offline; khi đăng nhập thiết bị mới, app tự tải lại payload theo `communityId` và `pinnedVersion`.
  - Hàng đợi offline lưu trạng thái bật/tắt chia sẻ để tự đẩy lên khi có mạng lại.
- **Giao diện người dùng:**
  - Lần đầu bật chia sẻ nếu **Hồ sơ công khai** chưa có tên hiển thị, mở hộp thoại yêu cầu nhập *"Tên hiển thị cộng đồng"*.
  - Dòng dấu vết tác giả hiển thị nhỏ gọn (~16px avatar tròn hoặc chữ cái đầu + tên), không lộ email.

## Testing Decisions

Áp dụng đúng 3 điểm kiểm thử (seams) đã thống nhất, chỉ kiểm tra hành vi bên ngoài:

1. **Seam chính — Integration test jsdom với `CommunityCatalogAdapter` giả trong bộ nhớ:**
   - Kiểm tra toàn bộ luồng end-to-end: bật/tắt chia sẻ, Chế độ Khách, nhập tên hiển thị lần đầu, duyệt/tìm kiếm Cộng đồng, thêm về Kho món, chống thêm trùng, đèn *"Có bản cập nhật"*, tách nhánh khi sửa, nhãn *"Tác giả đã gỡ"*, đối xứng Nguyên liệu cộng đồng, và báo cáo.
   - Tham khảo mẫu: `CustomFoods.integration`, `CloudMealImages.integration` (kèm các stub `f7-init`, `matchMedia`, `scrollTo`, `ResizeObserver` theo `AGENTS.md`).
2. **Unit test core (`community-catalog`):**
   - Kiểm tra dựng gói nhúng nguyên liệu, điều kiện hợp lệ, tính trạng thái tham chiếu, tách nhánh và gộp vào **Kho món**.
   - Tham khảo mẫu: `food-catalog.test`, `custom-food.test`.
3. **Unit test Adapter Supabase:**
   - Kiểm tra các lời gọi adapter với Supabase client giả lập.
   - Tham khảo mẫu: `supabase-cloud-sync.test`, `supabase-meal-media.test`.
   - Migration SQL được kiểm tra bằng review thủ công, không viết test tự động.

## Out of Scope

- Tương tác mạng xã hội: Feed, Like, Comment, Follow, số lượt thêm, bảng xếp hạng.
- Giao diện quản trị viên (admin dashboard) trong ứng dụng.
- Duyệt nội dung trước khi đăng (pre-moderation).
- Cho phép **Chế độ Khách** chia sẻ lên cộng đồng.
- Chia sẻ cả **Thực đơn tuần** hoặc **Ngày thực đơn**.
- Liên kết sống (tự động đổi số liệu thực đơn của người nhận khi tác giả sửa).
- Chống trùng theo tên với món trong bộ mặc định.
- Giới hạn tính năng theo **Gói dịch vụ** (Pro/Early Bird).

## Further Notes

- Thuật ngữ sử dụng nhất quán theo `GLOSSARY.md` (bao gồm mục **Cộng đồng** mới bổ sung) và **ADR-0012**.
- Các file migration SQL cần kèm hướng dẫn chạy thủ công trên Supabase SQL Editor ở đầu file, giống các migration hiện có trong dự án.
