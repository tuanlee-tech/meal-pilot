# MealPilot

Ứng dụng tự động lên thực đơn dinh dưỡng thể hình hằng tuần kèm danh sách đi chợ, thiết kế theo kiến trúc local-first trên trình duyệt và di động.

## Language

### Cơ thể & dinh dưỡng

**Hồ sơ cơ thể (Body Profile)**:
Tập hợp thông số giới tính, tuổi, chiều cao, cân nặng, % mỡ, bước chân/ngày, buổi tập/tuần và **Mục tiêu** — đầu vào của **Kế hoạch dinh dưỡng**. Code `BodyProfileInput`.
_Avoid_: user info, thông tin cá nhân

**Mục tiêu (Goal)**:
Định hướng dinh dưỡng gồm `cut`, `maintain`, hoặc `bulk`. Code `GoalType`.
_Avoid_: chế độ

**Kế hoạch dinh dưỡng (Nutrition Plan)**:
Kết quả tính toán BMR, TDEE, calo mục tiêu (khóa sàn an toàn 1200 kcal) và lượng đạm/béo/tinh bột theo gram từ **Hồ sơ cơ thể**. Code `NutritionPlanResult`.
_Avoid_: macro plan, diet

**Cột mốc cân nặng (Weight Milestone)**:
Một trong 3 mốc cân nặng trung gian; khi chạm mốc, **Kế hoạch dinh dưỡng** được tự động tính lại. Code `WeightMilestone`.

**Chỉ số cơ thể (Body Metric Entry)**:
Một bản ghi theo ngày gồm cân nặng, vòng eo, % mỡ, giấc ngủ, năng lượng và lượng nước uống. Code `BodyMetricEntry`.
_Avoid_: log, record

### Thực đơn

**Món ăn (Food Item)**:
Món ăn theo khẩu phần chuẩn cố định 1 người ăn kèm tổng calo, đạm/tinh bột/chất béo chính xác, **Liên kết công thức** (nếu có) và danh sách **Nguyên liệu**. Code `FoodItem`.
_Avoid_: recipe, dish

**Phong cách nấu (Cooking Style)**:
Bộ lọc sở thích chế biến gồm Tất cả, Nhanh 10p, Món Việt, hoặc Siêu thị. Code `CookingStyleFilter`.

**Kho món (Food Pool)**:
Tập hợp các **Món ăn** mặc định cộng với **Món của tôi** còn có thể chọn sau khi áp **Phong cách nấu** và loại bỏ món bị ẩn; khi kho rỗng cho một **Bữa**, hệ thống trả về mã `EMPTY_FOOD_POOL`.

**Bữa (Meal Slot)**:
Một trong 4 khung giờ ăn trong ngày gồm `breakfast`, `lunch`, `snack`, và `dinner`. Code `MealSlotType`.
_Avoid_: meal time

**Bữa đã lên (Planned Meal)**:
Một **Món ăn** giữ nguyên định lượng khẩu phần chuẩn 1 người ăn được gán vào một **Bữa** của **Ngày thực đơn**. Code `PlannedMeal`.

**Ngày thực đơn (Day Meal Plan)**:
Gói 4 **Bữa đã lên** của một ngày trong tuần, được phân vào **Đợt đi chợ** 1 hoặc 2. Code `DayMealPlan`.

**Thực đơn tuần (Weekly Plan)**:
Danh sách 7 **Ngày thực đơn** từ Thứ 2 đến Chủ Nhật do `generateWeeklyPlan` sinh ra.

**Đổi món (Reroll)**:
Thao tác thay thế **Món ăn** của một **Bữa đã lên** bằng một món khác hợp lệ trong **Kho món**.
_Avoid_: shuffle, random

**Liên kết công thức (Recipe Bookmark)**:
Đường dẫn bài đăng hoặc video hướng dẫn nấu (như Facebook Reel, TikTok, YouTube, trang web) được lưu gắn kèm **Món ăn** để người dùng bấm mở lại trực tiếp khi vào bếp thay vì phải tìm kiếm lại.
_Avoid_: tìm video YouTube, clip, tutorial

### Đi chợ

**Nguyên liệu (Ingredient)**:
Thành phần cấu tạo nên **Món ăn** gồm ước lượng khẩu phần đời thường, khối lượng gốc, calo và đạm/tinh bột/chất béo riêng cùng đơn giá VNĐ. Code `FoodIngredient` / `ScaledIngredient`.

**Đơn vị thân thuộc (Friendly Unit)**:
Cách hiển thị định lượng nguyên liệu đời thường (chén cơm, quả trứng, lòng bàn tay, thìa cà phê) thông qua `formatFriendlyUnit()`.
_Avoid_: hiển thị gram thô cho người dùng

**Chế độ đi chợ (Grocery Mode)**:
Cách gom danh sách mua sắm gồm `weekly_1` (Cả tuần), `split_2` (Nửa tuần), hoặc `custom_days` (Theo ngày). Code `GroceryMode`.

**Đợt đi chợ (Batch)**:
Nhóm 1 hoặc 2 dùng khi bật **Chế độ đi chợ** Nửa tuần để chia 7 **Ngày thực đơn** thành hai đợt mua sắm.

**Mục đi chợ (Grocery Item)**:
Tổng lượng một **Nguyên liệu** được cộng dồn trong phạm vi **Chế độ đi chợ**, kèm đơn giá và chi phí ước tính; mục do người dùng tự thêm là `ManualGroceryItem`. Code `GroceryItem`.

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
Số dư điểm tích lũy và trạng thái lượt xem/thưởng dùng để đổi **Quyền Pro**. Code `WalletState`.
_Avoid_: credits, coins

**Reverse Trial**:
Thời gian dùng thử 7 ngày **Quyền Pro** miễn phí tính từ lần mở ứng dụng đầu tiên.

**Quyền Pro (Pro Access)**:
Trạng thái mở khóa tính năng nâng cao từ nguồn `early_bird`, `pro_points`, `reverse_trial`, hoặc `expired`. Code `ProAccessStatus`.

**Đồng bộ Google Sheet (Sheet Sync)**:
Cơ chế đẩy dữ liệu sang Google Sheet qua Web App Apps Script do người dùng tự triển khai; đây là giải pháp tạm thời trước khi có Delta Sync (xem ADR 0001).
