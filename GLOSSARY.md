# MealPilot

Ứng dụng tự động lên thực đơn dinh dưỡng thể hình hằng tuần kèm danh sách đi chợ, thiết kế theo kiến trúc local-first trên trình duyệt và di động.

## Language

### Cơ thể & dinh dưỡng

**Hồ sơ cơ thể (Body Profile)**:
Tập hợp thông số giới tính, tuổi, chiều cao, cân nặng tham chiếu, % mỡ, bước chân/ngày, buổi tập/tuần và **Mục tiêu** — nguồn duy nhất quyết định **Kế hoạch dinh dưỡng**.
_Avoid_: user info, thông tin cá nhân

**Mốc khởi điểm (Initial Checkpoint)**:
Bản chụp bất biến của thông số cơ thể (cân nặng đầu, % mỡ đầu, ngày bắt đầu) ngay lần đầu người dùng lưu **Hồ sơ cơ thể** của mình; dùng làm mốc gốc xuyên suốt hành trình và không bị ghi đè bởi **Chỉ số cơ thể** hằng ngày hay **Hiệu chỉnh sinh học** (chỉ đặt lại khi người dùng xác nhận mở chu kỳ mới).
_Avoid_: cân nặng mặc định, start weight tạm

**Mục tiêu (Goal)**:
Định hướng dinh dưỡng gồm giảm mỡ, giữ cân, hoặc tăng cơ.
_Avoid_: chế độ

**Kế hoạch dinh dưỡng (Nutrition Plan)**:
Kết quả tính toán BMR, TDEE, calo mục tiêu (khóa sàn an toàn 1200 kcal) và lượng đạm/béo/tinh bột theo gram từ **Hồ sơ cơ thể**.
_Avoid_: macro plan, diet

**Cột mốc cân nặng (Weight Milestone)**:
Một trong 3 mốc cân nặng trung gian phản ánh tiến độ thực tế từ **Mốc khởi điểm** đến cân nặng đích dựa trên **Chỉ số cơ thể** mới nhất, không tự ý thay đổi **Kế hoạch dinh dưỡng**.

**Chỉ số cơ thể (Body Metric Entry)**:
Một bản ghi đo đạc theo ngày gồm cân nặng buổi sáng, vòng eo, % mỡ, giấc ngủ, năng lượng và lượng nước uống; chỉ dùng để theo dõi xu hướng thực tế và làm dữ liệu đầu vào khi người dùng chủ động chạy **Hiệu chỉnh sinh học**.
_Avoid_: log, record

**Hiệu chỉnh sinh học (Metabolic Recalibration)**:
Thao tác chủ động trong **Hồ sơ cơ thể** sau tối thiểu 1 tuần đo đạc, đối chiếu tốc độ thay đổi cân nặng thực tế với **Mục tiêu** chiến lược để cộng bù hoặc giảm trừ năng lượng và cập nhật lại **Kế hoạch dinh dưỡng**.

### Thực đơn

**Món ăn (Food Item)**:
Công thức gốc theo 1 khẩu phần chuẩn kèm định lượng tham chiếu, cách chế biến, **Liên kết công thức** (nếu có) và danh sách **Nguyên liệu**.
_Avoid_: recipe, dish

**Phong cách nấu (Cooking Style)**:
Bộ lọc sở thích chế biến gồm Tất cả, Nhanh 10p, Món Việt, hoặc Siêu thị.

**Kho món (Food Pool)**:
Danh mục cá nhân hóa gồm các **Món ăn** khởi tạo từ bộ mặc định (cho phép sửa, xóa ghi đè trên thiết bị hoặc khôi phục gốc) và **Món của tôi**, sau khi lọc theo **Phong cách nấu** và danh sách ẩn; mọi chỉnh sửa hoặc xóa tại đây đồng bộ ngay sang các **Bữa đã lên** chưa ăn trong tuần.

**Bữa (Meal Slot)**:
Một trong 4 khung giờ ăn chuẩn trong ngày gồm Bữa Sáng, Bữa Trưa, Bữa Xế, và Bữa Tối.
_Avoid_: meal time

**Cấu trúc bữa ăn (Meal Structure)**:
Lựa chọn số bữa ăn trong ngày áp dụng cho cả tuần theo một trong 3 mẫu cố định: 2 bữa (Trưa, Tối), 3 bữa (Sáng, Trưa, Tối), hoặc 4 bữa (Sáng, Trưa, Xế, Tối).
_Avoid_: chế độ ăn, lịch ăn

**Bữa đã lên (Planned Meal)**:
Một **Món ăn** duy nhất được gán vào một **Bữa** của **Ngày thực đơn** (hoặc bỏ trống khi ăn ngoài), áp dụng **Co giãn có chọn lọc** không giới hạn trần để tổng các bữa có món khớp định mức **Kế hoạch dinh dưỡng** của những bữa đó.
_Avoid_: meal item

**Co giãn có chọn lọc (Selective Scaling)**:
Cơ chế chỉ điều chỉnh định lượng các **Nguyên liệu** cân đong linh hoạt (như thịt cá, tinh bột, trứng) theo bước làm tròn thực tế trong khi giữ nguyên các thành phần đóng gói hoặc gia vị cố định, rồi cộng tổng dinh dưỡng trực tiếp từ các **Nguyên liệu** sau điều chỉnh.

**Ngày thực đơn (Day Meal Plan)**:
Danh sách các **Bữa đã lên** của một ngày trong tuần theo **Cấu trúc bữa ăn** đã chọn, được phân vào **Đợt đi chợ** 1 hoặc 2.

**Thực đơn tuần (Weekly Plan)**:
Danh sách 7 **Ngày thực đơn** từ Thứ 2 đến Chủ Nhật.

**Đổi món (Reroll)**:
Thao tác thay thế **Món ăn** của một **Bữa đã lên** bằng một món khác hợp lệ trong **Kho món** và tự động tính lại định lượng theo ngân sách bữa.
_Avoid_: shuffle, random

**Đổi buổi (Meal Swap)**:
Thao tác hoán đổi vị trí giữa hai **Bữa** trong cùng ngày hoặc khác ngày trong **Thực đơn tuần** (kể cả hoán đổi với bữa đang để trống), tự động co giãn lại định lượng theo ngân sách của vị trí mới.

**Liên kết công thức (Recipe Bookmark)**:
Đường dẫn bài đăng hoặc video hướng dẫn nấu (như Facebook Reel, TikTok, YouTube, trang web) được lưu gắn kèm **Món ăn** để người dùng bấm mở lại trực tiếp khi vào bếp thay vì phải tìm kiếm lại.
_Avoid_: tìm video YouTube, clip, tutorial

**Ảnh món ăn tùy chỉnh (Custom Meal Image)**:
Hình ảnh do người dùng tự chọn hoặc chụp cho một **Món ăn** trong **Kho món** (hoặc qua thao tác **Cập nhật ảnh**), được lưu trữ và đồng bộ gắn với **Món ăn** đó để hiển thị nhất quán trên toàn bộ **Thực đơn tuần**.
_Avoid_: ảnh tạm, upload rời rạc

### Đi chợ

**Nguyên liệu (Ingredient)**:
Thành phần cấu tạo nên **Món ăn** gồm ước lượng khẩu phần đời thường, khối lượng gốc, calo và đạm/tinh bột/chất béo riêng cùng đơn giá VNĐ.

**Đơn vị thân thuộc (Friendly Unit)**:
Cách hiển thị định lượng nguyên liệu đời thường (chén cơm, quả trứng, lòng bàn tay, thìa cà phê) thay cho con số định lượng thô.
_Avoid_: hiển thị gram thô cho người dùng

**Chế độ đi chợ (Grocery Mode)**:
Cách gom danh sách mua sắm gồm Cả tuần, Nửa tuần, hoặc Theo ngày.

**Đợt đi chợ (Batch)**:
Nhóm 1 hoặc 2 dùng khi bật **Chế độ đi chợ** Nửa tuần để chia 7 **Ngày thực đơn** thành hai đợt mua sắm.

**Mục đi chợ (Grocery Item)**:
Tổng lượng một **Nguyên liệu** được cộng dồn từ các **Bữa đã lên** trong phạm vi **Chế độ đi chợ**, kèm truy vết ngược về từng ngày/bữa sử dụng, khối lượng thực tế đã chốt mua, đơn giá và chi phí ước tính.

### Dữ liệu cá nhân

**Món của tôi (Custom Food)**:
**Món ăn** do người dùng tự tạo, lưu trên thiết bị và tham gia **Kho món** như món mặc định.
_Avoid_: món custom, món riêng

**Bản sao lưu (Backup File)**:
File JSON chứa toàn bộ dữ liệu ứng dụng của người dùng tại một thời điểm, bao gồm cả **Món của tôi**.
_Avoid_: export, file backup

**Khôi phục (Restore)**:
Thay thế toàn bộ dữ liệu hiện tại của ứng dụng bằng nội dung từ một **Bản sao lưu** hợp lệ.
_Avoid_: import, merge

### Ví & quyền Pro

**Ví điểm (Wallet)**:
Số dư điểm tích lũy và trạng thái lượt xem/thưởng dùng để đổi **Quyền Pro**.
_Avoid_: credits, coins

**Reverse Trial**:
Thời gian dùng thử 7 ngày **Quyền Pro** miễn phí tính từ lần mở ứng dụng đầu tiên.

**Quyền Pro (Pro Access)**:
Trạng thái mở khóa gói tự động hóa xoay ngẫu nhiên thực đơn (từ đặc quyền người dùng sớm, đổi điểm thưởng, hoặc thời gian dùng thử), trong khi mọi thao tác thiết lập và chỉnh sửa thủ công luôn miễn phí.

**Đồng bộ Google Sheet (Sheet Sync)**:
Cơ chế đẩy dữ liệu sang Google Sheet qua Web App Apps Script do người dùng tự triển khai; đây là giải pháp tạm thời trước khi có Delta Sync (xem ADR 0001).


### Tài khoản & Khởi tạo

**Tài khoản người dùng (User Account)**:
Danh tính xác thực qua Google hoặc Email, sở hữu một không gian dữ liệu riêng biệt (gồm **Hồ sơ cơ thể**, **Mốc khởi điểm**, **Chỉ số cơ thể**, **Thực đơn tuần**, **Kho món**, **Danh sách đi chợ** và **Ảnh món ăn tùy chỉnh**) tách bạch hoàn toàn giữa các người dùng và đồng bộ giữa các thiết bị.
_Avoid_: hồ sơ cá nhân, user profile

**Chế độ Khách (Guest Mode)**:
Trạng thái sử dụng ứng dụng ngay lập tức trên thiết bị hiện tại mà chưa cần đăng nhập; dữ liệu thuộc không gian cục bộ của Khách và có thể gộp lên **Tài khoản người dùng** trong lần đăng nhập đầu tiên.
_Avoid_: tài khoản ẩn danh, dùng thử không lưu

**Luồng khởi tạo ban đầu (Onboarding Flow)**:
Trải nghiệm hướng dẫn một lần duy nhất cho người dùng mới chưa có **Mốc khởi điểm** (chọn đăng nhập hoặc dùng **Chế độ Khách**, thiết lập **Hồ sơ cơ thể** để chốt **Mốc khởi điểm**, chọn **Cấu trúc bữa ăn** và **Phong cách nấu** trước khi vào màn hình chính).
_Avoid_: tutorial, màn hình giới thiệu chung
