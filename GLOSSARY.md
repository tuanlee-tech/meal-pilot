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
Công thức gốc theo 1 khẩu phần chuẩn cấu thành từ ít nhất một **Nguyên liệu** trong **Kho nguyên liệu**, với tổng năng lượng và đạm/tinh bột/chất béo được cộng trực tiếp 100% từ các **Nguyên liệu** thành phần, kèm cách chế biến, **Ảnh món ăn tùy chỉnh** và **Liên kết công thức** (nếu có).
_Avoid_: recipe, dish

**Kho món (Food Pool)**:
Danh mục món ăn cá nhân hóa không phân loại theo buổi ăn hay phong cách chế biến, gồm các **Món ăn** khởi tạo từ bộ mặc định (cho phép sửa, xóa ghi đè trên thiết bị hoặc khôi phục gốc), **Món của tôi** và **Món cộng đồng** đã thêm, sau khi trừ danh sách món bị ẩn; liên kết hai chiều với **Kho nguyên liệu** và đồng bộ mọi chỉnh sửa hoặc xóa ngay sang các **Bữa đã lên** chưa ăn trong tuần.

**Bữa (Meal Slot)**:
Một trong 4 khung giờ ăn chuẩn trong ngày gồm Bữa Sáng, Bữa Trưa, Bữa Xế, và Bữa Tối.
_Avoid_: meal time

**Cấu trúc bữa ăn (Meal Structure)**:
Lựa chọn số bữa ăn trong ngày áp dụng cho cả tuần theo một trong 3 mẫu cố định: 2 bữa (Trưa, Tối), 3 bữa (Sáng, Trưa, Tối), hoặc 4 bữa (Sáng, Trưa, Xế, Tối).
_Avoid_: chế độ ăn, lịch ăn

**Bữa đã lên (Planned Meal)**:
Tập hợp không, một hoặc nhiều **Món ăn** được người dùng thêm (hoặc hệ thống điền tự động) vào một **Bữa** của **Ngày thực đơn** (hoặc để trống khi ăn ngoài), áp dụng **Co giãn có chọn lọc** để tổng các bữa có món khớp định mức **Kế hoạch dinh dưỡng** và cho phép người dùng chỉnh trực tiếp khối lượng từng **Nguyên liệu**.
_Avoid_: meal item

**Co giãn có chọn lọc (Selective Scaling)**:
Cơ chế chỉ điều chỉnh định lượng các **Nguyên liệu** cân đong linh hoạt (như thịt cá, tinh bột, trứng) theo bước làm tròn thực tế trong khi giữ nguyên các thành phần đóng gói hoặc gia vị cố định, rồi cộng tổng dinh dưỡng trực tiếp từ các **Nguyên liệu** sau điều chỉnh.

**Ngày thực đơn (Day Meal Plan)**:
Danh sách các **Bữa đã lên** của một ngày trong tuần theo **Cấu trúc bữa ăn** đã chọn, được phân vào **Đợt đi chợ** 1 hoặc 2.

**Thực đơn tuần (Weekly Plan)**:
Danh sách 7 **Ngày thực đơn** từ Thứ 2 đến Chủ Nhật.

**Đổi món (Reroll)**:
Thao tác thay thế một **Món ăn** trong **Bữa đã lên** bằng một món khác hợp lệ từ **Kho món** chung và tự động tính lại định lượng theo ngân sách bữa.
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

**Kho nguyên liệu (Ingredient Catalog)**:
Danh mục nguyên liệu dùng chung giữa màn hình Mua sắm và **Kho món**, khởi tạo từ bộ nguyên liệu chuẩn kèm các **Nguyên liệu** do người dùng tự thêm, chỉnh sửa hoặc **Nguyên liệu cộng đồng** đã thêm; là nguồn sự thật duy nhất về dinh dưỡng, đơn giá và ảnh thu nhỏ của từng **Nguyên liệu**.
_Avoid_: danh sách mua lẻ, kho thực phẩm tạm

**Nguyên liệu (Ingredient)**:
Thành phần cơ sở trong **Kho nguyên liệu** dùng để đi chợ và cấu thành **Món ăn**, gồm đơn vị đo, năng lượng và đạm/tinh bột/chất béo trên một mốc định lượng chuẩn (100g, 100ml hoặc 1 đơn vị), đơn giá VNĐ, nhóm đi chợ, khả năng co giãn và ảnh thu nhỏ đại diện.

**Đơn vị thân thuộc (Friendly Unit)**:
Cách hiển thị định lượng nguyên liệu đời thường (chén cơm, quả trứng, lòng bàn tay, thìa cà phê) thay cho con số định lượng thô.
_Avoid_: hiển thị gram thô cho người dùng

**Chế độ đi chợ (Grocery Mode)**:
Cách gom danh sách mua sắm gồm Cả tuần, Nửa tuần, hoặc Theo ngày.

**Đợt đi chợ (Batch)**:
Nhóm 1 hoặc 2 dùng khi bật **Chế độ đi chợ** Nửa tuần để chia 7 **Ngày thực đơn** thành hai đợt mua sắm.

**Mục đi chợ (Grocery Item)**:
Tổng lượng cần mua của một **Nguyên liệu** từ **Kho nguyên liệu** được cộng dồn từ các **Bữa đã lên** trong phạm vi **Chế độ đi chợ** cùng lượng người dùng đánh dấu cần mua thêm ngoài thực đơn, kèm ảnh thu nhỏ, truy vết ngược về từng ngày/bữa sử dụng, khối lượng thực tế đã chốt mua, đơn giá và chi phí ước tính.

### Cộng đồng

**Món cộng đồng (Community Food)**:
**Món ăn** được **Người đóng góp** chia sẻ công khai để người khác thêm về **Kho món** ở đúng phiên bản tại thời điểm thêm.
_Avoid_: món public, món share

**Nguyên liệu cộng đồng (Community Ingredient)**:
**Nguyên liệu** được **Người đóng góp** chia sẻ công khai để người khác thêm về **Kho nguyên liệu** ở đúng phiên bản tại thời điểm thêm.
_Avoid_: nguyên liệu public, nguyên liệu share

**Người đóng góp (Contributor)**:
**Tài khoản người dùng** đã chia sẻ ít nhất một **Món cộng đồng** hoặc **Nguyên liệu cộng đồng**, hiển thị qua **Hồ sơ công khai**.

**Hồ sơ công khai (Public Profile)**:
Tên hiển thị và ảnh đại diện của **Người đóng góp** mà người khác nhìn thấy, không bao giờ gồm email.
_Avoid_: user profile

**Bản tách nhánh (Fork)**:
**Món cộng đồng** hoặc **Nguyên liệu cộng đồng** đã thêm về mà người dùng tự chỉnh sửa, trở thành bản riêng nhưng vẫn giữ ghi nguồn **Người đóng góp** và ngừng nhận cập nhật mới.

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

**Gói dịch vụ (Plan Tier)**:
Cấp độ sử dụng của người dùng gồm **Cơ bản** (miễn phí mọi thao tác thủ công), **Early Bird** (mở khóa toàn bộ **Quyền Pro** cho người dùng sớm), và **Pro** (mở khóa **Quyền Pro** bằng **Ví điểm** theo chu kỳ 30 ngày).

**Đồng bộ Google Sheet (Sheet Sync)**:
Cơ chế đẩy dữ liệu sang Google Sheet qua Web App Apps Script do người dùng tự triển khai; đây là giải pháp tạm thời trước khi có Delta Sync (xem ADR 0001).


### Tài khoản & Khởi tạo

**Tài khoản người dùng (User Account)**:
Danh tính xác thực qua Google hoặc Email, sở hữu một không gian dữ liệu riêng biệt (gồm **Hồ sơ cơ thể**, **Mốc khởi điểm**, **Chỉ số cơ thể**, **Thực đơn tuần**, **Kho món**, **Kho nguyên liệu**, **Danh sách đi chợ** và **Ảnh món ăn tùy chỉnh**) tách bạch hoàn toàn giữa các người dùng và đồng bộ giữa các thiết bị.
_Avoid_: hồ sơ cá nhân, user profile

**Chế độ Khách (Guest Mode)**:
Trạng thái sử dụng ứng dụng ngay lập tức trên thiết bị hiện tại mà chưa cần đăng nhập; dữ liệu thuộc không gian cục bộ của Khách và có thể gộp lên **Tài khoản người dùng** trong lần đăng nhập đầu tiên.
_Avoid_: tài khoản ẩn danh, dùng thử không lưu

**Luồng khởi tạo ban đầu (Onboarding Flow)**:
Trải nghiệm hướng dẫn một lần duy nhất cho người dùng mới chưa có **Mốc khởi điểm** (chọn đăng nhập hoặc dùng **Chế độ Khách**, thiết lập **Hồ sơ cơ thể** để chốt **Mốc khởi điểm**, và chọn **Cấu trúc bữa ăn** trước khi vào màn hình chính).
_Avoid_: tutorial, màn hình giới thiệu chung

**Tour làm quen (Welcome Tour)**:
Phần giới thiệu nhanh 4 khu vực chính của ứng dụng, hiện một lần sau **Luồng khởi tạo ban đầu** và có thể xem lại từ tab Tài khoản.
_Avoid_: tutorial, onboarding
