# 03: Đèn "Có bản cập nhật", tách nhánh khi sửa và nhãn "Tác giả đã gỡ"

## Parent

- [spec.md](../spec.md)

## What to build

Bổ sung cơ chế quản lý vòng đời cho **Món cộng đồng** đã thêm về **Kho món**. Khi tác giả lưu phiên bản mới trên cloud, món tương ứng trong **Kho món** của người nhận hiện chấm nhỏ kèm chữ *"Có bản cập nhật"*. Bấm vào sẽ mở màn đối chiếu nhanh calo/macro (cũ → mới) với hai lựa chọn *"Cập nhật"* (cập nhật phiên bản mới và tính lại các **Bữa đã lên** chưa ăn trong tuần, giữ nguyên bữa đã ăn) hoặc *"Giữ bản hiện tại"*. Khi người nhận tự chỉnh sửa món đang tham chiếu, hệ thống tạo **Bản tách nhánh (Fork)** thành bản riêng của họ, giữ dòng *"dựa trên món của <tên tác giả>"* và ngừng báo cập nhật. Nếu tác giả đã tắt chia sẻ hoặc xóa món, món trong **Kho món** của người nhận hiện nhãn nhỏ *"Tác giả đã gỡ"* và không báo cập nhật nữa.

**Blocked by:** community-sharing/issues/02-duyet-tim-va-them-mon-cong-dong.md

**Status:** ready-for-agent

**Model tier:** Mạnh — xử lý state machine vòng đời tham chiếu (`latest | update-available | forked | removed`), đối chiếu và đồng bộ bữa chưa ăn.

## Acceptance criteria

- [ ] Kiểm tra phiên bản mới nhất cho các **Món cộng đồng** đang tham chiếu và hiển thị đèn *"Có bản cập nhật"* khi có phiên bản mới hơn.
- [ ] Màn đối chiếu hiển thị calo/macro cũ → mới; chọn *"Cập nhật"* sẽ cập nhật bản cục bộ, nâng `pinnedVersion` và tính lại các **Bữa đã lên** chưa ăn trong tuần.
- [ ] Khi người dùng tự sửa **Món cộng đồng** đã thêm, hệ thống tạo **Bản tách nhánh** độc lập, hiển thị *"dựa trên món của <tên tác giả>"* và ngừng kiểm tra cập nhật.
- [ ] Khi bản gốc bị tác giả tắt chia sẻ hoặc xóa, món trong **Kho món** hiện nhãn *"Tác giả đã gỡ"* và không báo cập nhật.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
