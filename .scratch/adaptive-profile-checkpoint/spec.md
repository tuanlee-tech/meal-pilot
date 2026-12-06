**Status:** ready-for-agent

# Mốc khởi điểm bất biến & Hiệu chỉnh sinh học theo tuần

## Problem Statement

Người dùng gặp 3 bất cập lớn khi theo dõi cân nặng và điều chỉnh thực đơn:

1. Nhập cân nặng buổi sáng đang tự động ghi đè **Hồ sơ cơ thể** và tính lại thực đơn làm nhảy định lượng thực đơn hằng ngày.
2. Thêm/xóa lịch sử cân làm trôi mất mốc cân xuất phát ban đầu, đồng thời chưa phân biệt rõ dữ liệu mẫu lúc mới mở ứng dụng với hồ sơ thật lần đầu người dùng lưu.
3. Công thức tĩnh hiện tại điều chỉnh ngược chiều chiến lược khi cuối tuần cân giảm quá nhanh hoặc chững/tăng cân ngoài ý muốn, gây sai lệch lượng năng lượng và định lượng thực đơn so với **Mục tiêu**.

## Solution

Tách rời hoàn toàn **Chỉ số cơ thể** hằng ngày khỏi **Kế hoạch dinh dưỡng**. Chốt cứng **Mốc khởi điểm** bất biến ngay lần đầu người dùng lưu **Hồ sơ cơ thể** thực của mình (cân nặng đầu, % mỡ đầu, ngày bắt đầu) và không bị ghi đè khi thêm/xóa lịch sử cân. Bổ sung tính năng **Hiệu chỉnh sinh học** thích nghi theo chu kỳ tối thiểu 7 ngày (với tối thiểu 3 lần cân) ngay trong màn hình **Hồ sơ cơ thể**, chỉ tính toán lại năng lượng/đạm dựa trên dữ liệu đo đạc thực tế khi người dùng chủ động nhấn nút.

## User Stories

1. Là người dùng, khi mới mở ứng dụng chưa từng lưu hồ sơ riêng, tôi muốn thấy rõ trạng thái đang dùng thông số mẫu tham khảo và được mời lưu **Hồ sơ cơ thể** đầu tiên để chốt **Mốc khởi điểm**, để hệ thống có mốc gốc so sánh xuyên suốt hành trình.

2. Là người dùng, ngay lần đầu bấm lưu **Hồ sơ cơ thể**, tôi muốn hệ thống chốt cứng **Mốc khởi điểm** (cân nặng đầu, % mỡ đầu, ngày bắt đầu) làm mốc gốc xuyên suốt hành trình, không bị mất khi sau này thêm hoặc xóa bản ghi cân.

3. Là người dùng, sau khi đã chốt **Mốc khởi điểm**, khi mở lại **Hồ sơ cơ thể** tôi muốn thấy cân nặng gốc và % mỡ gốc được hiển thị khóa chỉ đọc (nhãn Checkpoint gốc) để không vô tình ghi đè mốc xuất phát.

4. Là người dùng, tôi vẫn muốn chỉnh sửa được các thông số vận động và nhân khẩu học/chiến lược (số bước đi bộ/ngày, số buổi tập/tuần, cân nặng đích, **Mục tiêu**, giới tính/tuổi/chiều cao nếu nhập nhầm) mà không làm mất **Mốc khởi điểm**, và khi lưu chỉ tính lại khẩu phần các bữa chưa ăn thay vì xáo trộn các món đã xếp.

5. Là người dùng, khi nhập **Chỉ số cơ thể** buổi sáng (cân nặng, vòng eo, % mỡ, giấc ngủ, năng lượng, nước), tôi muốn bản ghi chỉ cập nhật biểu đồ xu hướng, thẻ cân nặng hiện tại và tiến độ **Cột mốc cân nặng**, tuyệt đối không làm đổi calo/macro của **Kế hoạch dinh dưỡng** hay định lượng thực đơn.

6. Là người dùng, khi xóa bất kỳ bản ghi **Chỉ số cơ thể** nào trong lịch sử, tôi muốn cả **Mốc khởi điểm** lẫn **Kế hoạch dinh dưỡng** hiện hành đều được giữ nguyên không bị ghi đè ngược.

7. Là người dùng, trên màn hình Hôm nay tôi muốn thấy đồng thời cân nặng hiện tại từ lần cân mới nhất, độ chênh lệch so với **Mốc khởi điểm**, và trạng thái đạt mốc trên 3 **Cột mốc cân nặng** mà không tự ý đổi khẩu phần khi chạm mốc.

8. Là người dùng, trong màn hình **Hồ sơ cơ thể**, khi chưa đủ 7 ngày kể từ **Mốc khởi điểm**/lần hiệu chỉnh trước hoặc có dưới 3 lần cân trong 7 ngày qua, tôi muốn nút **Hiệu chỉnh sinh học** ở trạng thái khóa kèm chỉ dẫn rõ còn thiếu bao nhiêu ngày và bao nhiêu lần cân.

9. Là người dùng, khi đã qua tối thiểu 7 ngày và có ít nhất 3 bản ghi cân nặng trong 7 ngày gần nhất, tôi muốn nút **Hiệu chỉnh sinh học** mở khóa và hiển thị tóm tắt trung bình trượt cân nặng tuần qua cùng tốc độ thay đổi thực tế.

10. Là người dùng, khi nhấn **Hiệu chỉnh sinh học** ở chiến lược Giảm mỡ: nếu giảm quá nhanh vượt ngưỡng an toàn (`> 0.8%` trọng lượng/tuần) tôi muốn được cộng bù 100-300 kcal để giữ cơ; nếu giảm chậm/chững hoặc tăng cân (`< 0.5%` trọng lượng/tuần hoặc dương) tôi muốn được giảm trừ 100-300 kcal (không bao giờ thấp hơn khóa sàn `1200 kcal`), đồng thời cập nhật Đạm theo LBM thực tế mới.

11. Là người dùng, khi nhấn **Hiệu chỉnh sinh học** ở chiến lược Tăng cơ hoặc Giữ cân: tôi muốn hệ thống đối chiếu tốc độ trung bình trượt với dải mục tiêu (`+0.25%` đến `+0.4%`/tuần cho tăng cơ; biên đứng cân `±0.2%`/tuần cho giữ cân) để cộng bù hoặc giảm trừ 100-300 kcal đúng chiều, giữ khóa sàn `1200 kcal` và cập nhật lại Đạm theo LBM mới.

12. Là người dùng, ngay sau khi **Hiệu chỉnh sinh học** hoàn tất, tôi muốn các **Bữa đã lên** chưa ăn trong tuần tự động được tính lại định lượng theo ngân sách mới mà giữ nguyên món và dấu tích đã ăn, đồng thời nút hiệu chỉnh khóa lại chờ đủ chu kỳ 7 ngày kế tiếp.

13. Là người dùng, khi hoàn thành một giai đoạn và muốn bắt đầu hành trình hoàn toàn mới, tôi muốn có thể bấm nút phụ **Đặt lại Checkpoint mới** (có hộp thoại xác nhận rõ ràng) để mở khóa nhập lại cân nặng/% mỡ gốc mới và xóa bộ bù trừ hiệu chỉnh cũ.

14. Là người dùng cũ đã có dữ liệu lưu từ phiên bản trước hoặc **Bản sao lưu** JSON cũ/mới, tôi muốn ứng dụng tải và khôi phục an toàn mà không lỗi schema.

## Implementation Decisions

- Mở rộng mô hình lưu trữ với `baselineCheckpoint` (`{ weightKg, bodyFatPct, capturedAt, targetWeightKg }` hoặc `null` khi còn ở trạng thái dữ liệu mẫu chưa chốt) và `metabolicAdjustment` (`{ deltaCalories, lastRecalibratedAt, referenceWeightKg, referenceBodyFatPct }`), khai báo `.optional().default(...)` đặt trước mọi `.transform(...)` trong schema Zod và giữ nguyên `SCHEMA_VERSION` để tương thích ngược 100%.
- Hợp đồng hàm lõi thuần: (a) hàm kiểm tra điều kiện mở khóa nhận mốc thời gian gốc (`lastRecalibratedAt ?? baselineCheckpoint.capturedAt`), ngày hiện tại và danh sách bản ghi cân để trả về trạng thái mở khóa, số ngày còn thiếu, số lần cân còn thiếu trong cửa sổ 7 ngày, cân nặng trung bình trượt 7 ngày và tốc độ biến thiên theo tuần; (b) hàm tính hiệu chỉnh thích nghi cộng độ lệch calo mới (kẹp biên bước chỉnh 100..300 kcal mỗi kỳ) vào `deltaCalories` tích lũy, tính lại LBM/Đạm từ cân nặng tham chiếu mới và áp khóa sàn `1200 kcal` cuối cùng.
- Tách bạch hoàn toàn các action ghi/xóa **Chỉ số cơ thể** trong store: chỉ cập nhật mảng `metrics`, không chạm `profile`, `baselineCheckpoint`, `metabolicAdjustment` hay `days`.
- Action lưu **Hồ sơ cơ thể**: nếu `baselineCheckpoint === null` thì khởi tạo **Mốc khởi điểm** từ thông số vừa nhập; nếu đã có `baselineCheckpoint` thì giữ nguyên cân nặng/% mỡ gốc của checkpoint và chỉ cập nhật các thông số vận động/nhân khẩu/mục tiêu rồi tính co giãn lại các bữa chưa ăn (khi chưa có thuật toán co giãn của spec kế tiếp thì bảo toàn danh sách bữa hiện tại thay vì bốc ngẫu nhiên lại không seed).
- Giao diện Framework7 trong sheet **Hồ sơ cơ thể** và trang Hôm nay: phân tách rõ khối **Mốc khởi điểm**, khối **Hiệu chỉnh sinh học hàng tuần** (trạng thái khóa/mở + thông tin đếm ngược) và nút phụ **Đặt lại Checkpoint mới** có xác nhận.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Chỉ kiểm thử hành vi công khai qua các ranh giới module và giao diện người dùng; giữ test độc lập với chi tiết cài đặt bên trong.
- **3 seam kiểm thử chính**:
  1. Hàm thuần kiểm tra điều kiện mở khóa `>= 7` ngày và `>= 3` lần cân trong 7 ngày gần nhất, công thức bù trừ 100-300 kcal cho cả Giảm mỡ / Giữ cân / Tăng cơ, khóa sàn `1200 kcal`, và tương thích schema cũ thiếu `baselineCheckpoint`/`metabolicAdjustment`.
  2. Action của store ứng dụng: xác minh `addBodyMetric`/`deleteBodyMetric` không đổi calo/thực đơn, lưu hồ sơ lần đầu chốt checkpoint, chạy hiệu chỉnh khóa chu kỳ 7 ngày, và cả bộ bù trừ hiệu chỉnh được đặt lại khi **Đặt lại Checkpoint mới**.
  3. Test tích hợp UI Framework7 trên sheet **Hồ sơ cơ thể** và trang Hôm nay, stub `matchMedia`, `scrollTo`, `ResizeObserver`.

## Out of Scope

- Đồng bộ đám mây lịch sử hiệu chỉnh.
- Tự động chạy hiệu chỉnh ngầm không cần người dùng bấm xác nhận.
- Biểu đồ dự báo cân nặng bằng AI.

## Further Notes

Tham chiếu `ADR-0006`, `ADR-0007` và `.scratch/phase-2-design/design-tree.md`.
