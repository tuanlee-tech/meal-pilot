# Tách bạch Ghi cân hằng ngày, Mốc khởi điểm bất biến và Hiệu chỉnh sinh học chu kỳ 7 ngày

MealPilot tách rời hoàn toàn thao tác ghi **Chỉ số cơ thể** buổi sáng khỏi việc tính toán **Kế hoạch dinh dưỡng**: bản ghi cân nặng hằng ngày chỉ dùng để vẽ biểu đồ xu hướng và cập nhật trạng thái đạt mốc trên 3 **Cột mốc cân nặng**, tuyệt đối không tự động ghi đè **Hồ sơ cơ thể** hay làm nhảy calo và định lượng thực đơn.

Ngay lần đầu tiên người dùng lưu **Hồ sơ cơ thể** thực của mình (thay thế dữ liệu mẫu khởi tạo), hệ thống chốt cứng **Mốc khởi điểm** bất biến (cân nặng đầu, tỷ lệ mỡ đầu, ngày bắt đầu) không bị ghi đè khi thêm hoặc xóa lịch sử cân và chỉ đặt lại khi người dùng chủ động xác nhận mở chu kỳ mới.

Việc tinh chỉnh năng lượng và đạm theo biến chuyển thực tế chỉ diễn ra khi người dùng chủ động nhấn nút **Hiệu chỉnh sinh học** trong **Hồ sơ cơ thể** (mở khóa khi đã qua tối thiểu 7 ngày kể từ **Mốc khởi điểm** hoặc lần hiệu chỉnh trước và có ít nhất 3 bản ghi cân nặng trong 7 ngày gần nhất): thuật toán tính trung bình trượt 7 ngày để đối chiếu tốc độ thay đổi cân nặng với **Mục tiêu** chiến lược, tự động cộng bù hoặc giảm trừ trong biên an toàn 100-300 kcal/lần (giữ khóa sàn `1200 kcal`), cập nhật lại lượng đạm theo khối lượng nạc (LBM) mới, co giãn lại các **Bữa đã lên** chưa ăn trong tuần rồi khóa nút chờ đủ chu kỳ 7 ngày kế tiếp.

## Considered Options

- **Tự động ghi đè `Hồ sơ cơ thể` và tính lại công thức tĩnh Katch-McArdle mỗi sáng khi nhập cân (cơ chế cũ)**: Bị loại bỏ vì dao động tích nước hằng ngày làm nhảy khẩu phần thực đơn liên tục, xóa mất mốc cân xuất phát, và điều chỉnh ngược chiều chiến lược (cắt giảm calo sâu hơn khi người dùng đang tụt cân quá nhanh hoặc cộng thêm calo khi tăng cân ngoài ý muốn lúc giảm mỡ).

- **Mở nút hiệu chỉnh chỉ dựa trên khoảng cách 7 ngày giữa 2 lần cân lẻ mà không yêu cầu tối thiểu 3 bản ghi và khóa chu kỳ**: Bị loại bỏ vì một số đo đơn lẻ cuối tuần dễ nhiễu bởi bữa ăn mặn/tích nước và dễ bị bấm liên tiếp gây cộng dồn sai lệch calo.

- **Khóa cứng toàn bộ thông số trong `Hồ sơ cơ thể` sau lần lưu đầu tiên**: Bị loại bỏ vì người dùng vẫn cần điều chỉnh mức độ vận động (bước chân/ngày, buổi tập/tuần), cân nặng đích hoặc sửa sai chiều cao/tuổi mà không muốn phá vỡ **Mốc khởi điểm**.
