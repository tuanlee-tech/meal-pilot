# Giữ cố định 1 khẩu phần chuẩn và mở trực tiếp Liên kết công thức

MealPilot giữ nguyên khối lượng **Nguyên liệu** và chỉ số dinh dưỡng của **1 khẩu phần chuẩn cố định** (hiển thị đạm, tinh bột, chất béo tới 1 chữ số thập phân kèm bảng macro từng thành phần trên trang chi tiết), đồng thời mở **Liên kết công thức** trực tiếp ra trình duyệt hoặc ứng dụng ngoài thay vì nhân tỷ lệ khẩu phần theo TDEE hay nhúng trình phát YouTube nội bộ. Công thức đời thực dùng các đơn vị rời rạc (*5 cái Mandu*, *1 lát phô mai*, *20ml sốt Teriyaki*, *1 hộp sữa chua*) và nguồn video thực tế chủ yếu nằm trên Facebook Reel hoặc TikTok không hỗ trợ nhúng iframe ổn định; việc co giãn tuyến tính theo `targetCalories / 1750` rồi làm tròn bậc 10g vừa làm hỏng tỷ lệ nấu nướng trong bếp, vừa gây sai số giữa tổng bữa ăn và tổng các nguyên liệu thành phần.

## Considered Options

- **Co giãn tuyến tính theo TDEE (`targetCalories / 1750`) và nhúng modal `youtube-nocookie.com`**: Đã dùng ở bản đầu nhưng bị loại bỏ vì làm lệch số lẻ macro so với bảng chuẩn 21 món, làm méo định lượng nguyên liệu đóng gói/đếm chiếc, và không mở được bộ 21 video gốc trên Facebook Reel.
