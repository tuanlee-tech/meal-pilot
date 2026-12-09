# 02: Duyệt, tìm và thêm Món cộng đồng về Kho món (tham chiếu cố định phiên bản)

## Parent

- [spec.md](../spec.md)

## What to build

Hoàn thiện mục *"Cộng đồng"* trong **Kho món** cho phép người dùng duyệt danh sách **Món cộng đồng** sắp xếp theo *"Mới nhất"*, tìm kiếm theo tên (hỗ trợ bỏ dấu tiếng Việt) và xem thẻ món gọn (ảnh, tên, calo/macro, dòng nhỏ *"bởi <tên>"*). Khi bấm *"Thêm vào Kho món"*, hệ thống chỉ lưu **tham chiếu cố định phiên bản** (`communityId`, `pinnedVersion`, ảnh chụp tên/avatar tác giả) vào dữ liệu đồng bộ đám mây, đồng thời lưu bản đầy đủ cục bộ để dùng offline và tham gia bộ sinh thực đơn tự động. Nút trên thẻ đổi thành *"Đã có trong kho"* để tránh thêm trùng (nhưng vẫn cho phép thêm món trùng tên với bộ mặc định). Khi đăng nhập trên thiết bị mới, app tự động tải đúng phiên bản đã ghim. Khi offline, mục *"Cộng đồng"* hiển thị trạng thái trống với lời nhắn thân thiện.

**Blocked by:** community-sharing/issues/01-ho-so-cong-khai-va-chia-se-mon-an.md

**Status:** ready-for-agent

**Model tier:** Mạnh — xử lý mô hình tham chiếu cố định phiên bản, tách biệt dữ liệu đồng bộ cloud và cache cục bộ, tích hợp bộ sinh thực đơn.

## Acceptance criteria

- [ ] Mục *"Cộng đồng"* trong **Kho món** hiển thị danh sách sắp xếp *"Mới nhất"*, tìm kiếm theo tên bỏ dấu tiếng Việt, không có tương tác xã hội hay bộ đếm lượt thêm.
- [ ] Bấm *"Thêm vào Kho món"* lưu tham chiếu cố định phiên bản vào state đồng bộ và bản đầy đủ vào lưu trữ cục bộ; nút đổi thành *"Đã có trong kho"*.
- [ ] Món đã thêm hiển thị trong **Kho món** kèm dòng nhỏ *"bởi <tên>"* (ảnh chụp tại thời điểm thêm) và hoạt động bình thường với **Thực đơn tuần** cũng như bộ sinh thực đơn tự động.
- [ ] Cloud snapshot chỉ chứa tham chiếu, không chứa payload đầy đủ của món cộng đồng; thiết bị mới tự tải lại đúng phiên bản đã ghim.
- [ ] Dùng được món đã thêm khi offline; mục *"Cộng đồng"* hiện trạng thái trống thân thiện khi không có mạng (không nhắc thuật ngữ kỹ thuật).
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
