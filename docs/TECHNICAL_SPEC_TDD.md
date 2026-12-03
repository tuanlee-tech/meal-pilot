# ĐẶC TẢ KỸ THUẬT & BỘ 17 TEST CASES TDD BẮT BUỘC

Mọi hằng số nghiệp vụ phải import từ `src/config/constants.ts`. Toàn bộ 4 module trong `src/core/` là Pure TypeScript, không phụ thuộc DOM/React.

---

## Module 1: `src/core/calculator.ts`

### Công thức toán học chuẩn sinh học
1. **Chặn tỷ lệ mỡ hợp lệ (`clampedBodyFatPct`):**
   - `clampedBodyFatPct = Math.min(NUTRITION_CONSTANTS.MAX_BODY_FAT_PCT, Math.max(NUTRITION_CONSTANTS.MIN_BODY_FAT_PCT, bodyFatPct))`
2. **Khối lượng cơ nạc (`lbmKg`):**
   - `lbmKg = round1(weightKg * (1 - clampedBodyFatPct / 100))`
3. **BMR (Katch-McArdle):**
   - `bmr = Math.round(370 + 21.6 * lbmKg)`
4. **Hệ số vận động (`pal`):**
   - `stepsBonus = Math.min(PAL_MAX_STEPS_BONUS, Math.max(0, (dailySteps / 10000) * PAL_MAX_STEPS_BONUS))`
   - `workoutBonus = Math.min(PAL_MAX_WORKOUT_BONUS, Math.max(0, (workoutsPerWeek / 5) * PAL_MAX_WORKOUT_BONUS))`
   - `pal = round3(PAL_BASE + stepsBonus + workoutBonus)`
5. **TDEE & Calo mục tiêu (`targetCalories`):**
   - `tdee = Math.round(bmr * pal)`
   - `rawCalories`:
     - `'cut'`: `tdee - DEFAULT_DEFICIT_KCAL`
     - `'bulk'`: `tdee + DEFAULT_BULK_SURPLUS_KCAL`
     - `'maintain'`: `tdee`
   - **Khóa sàn an toàn:** `targetCalories = Math.max(MIN_SAFE_CALORIES, rawCalories)`
6. **Phân bổ Macro:**
   - `proteinGrams = Math.round(lbmKg * PROTEIN_PER_KG_LBM)`
   - `fatGrams = Math.max(MIN_FAT_GRAMS, Math.round((targetCalories * FAT_CALORIE_RATIO) / 9))`
   - `carbsGrams = Math.max(0, Math.round((targetCalories - proteinGrams * 4 - fatGrams * 9) / 4))`
7. **Chia 3 cột mốc giảm cân (`calculateWeightMilestones`) & Tự cập nhật khẩu phần (`recalculateOnMilestoneCheck`):**
   - Chia quãng `startWeightKg -> targetWeightKg` làm 3 chặng đều nhau (`step = (startWeightKg - targetWeightKg) / 3`), mỗi mốc làm tròn `0.1 kg` (mốc 3 chính là `targetWeightKg`).
   - `reached = currentWeightKg <= milestone.targetKg` (với mục tiêu giảm cân).
   - `recalculateOnMilestoneCheck(profile, startWeightKg, targetWeightKg)`: trả về `{ milestoneReached, updatedPlan }`, trong đó `updatedPlan` tính lại theo `profile.weightKg` mới.

### Test Cases (TC-01 .. TC-05) — `calculator.test.ts`
- **TC-01:** Tính chuẩn LBM, BMR, PAL, TDEE và Macro cho hồ sơ chuẩn (79kg, 29.5% BF, 7000 bước, 3 buổi tập/tuần, `goal: 'cut'`).
- **TC-02:** Khóa sàn calo an toàn `MIN_SAFE_CALORIES` (1200 kcal) khi người nhẹ cân cắt calo quá thấp; đồng thời khóa sàn `MIN_FAT_GRAMS` (40g).
- **TC-03:** Chặn biên tỷ lệ mỡ cơ thể `[MIN_BODY_FAT_PCT (8%), MAX_BODY_FAT_PCT (55%)]` khi đầu vào bất thường (VD: 3% hoặc 72%).
- **TC-04:** Chia 3 cột mốc cân nặng chính xác (VD: 79kg -> 65kg: mốc 1 `74.3kg`, mốc 2 `69.7kg`, mốc 3 `65kg`) và nhận diện đúng cột mốc đã chạm.
- **TC-05:** Tự động cập nhật lại TDEE/Calo/Macro mới thấp hơn khi người dùng chạm cột mốc cân nặng mới (VD: từ 79kg xuống 74kg).

---

## Module 2: `src/core/unit-converter.ts`

### Công thức quy đổi & co giãn khẩu phần
1. **`scalePortionByCalories(baseAmount, unitCategory, targetCalories)`:**
   - Hệ số tỷ lệ: `ratio = targetCalories / NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES`
   - `raw = baseAmount * ratio`
   - `'protein_meat'`: làm tròn bội số `MEAT_ROUND_STEP_G` (10g) và khóa sàn `MIN_MEAT_GRAMS` (50g).
   - `'carb_rice'`: làm tròn bội số `MEAT_ROUND_STEP_G` (10g), tối thiểu `50g`.
   - `'fat_oil'`: làm tròn bội số `FAT_SPOON_STEP_ML` (5ml), tối thiểu `FAT_SPOON_STEP_ML`.
   - `'egg'`: `Math.max(1, Math.round(raw))`.
   - `'veggie' | 'other'`: làm tròn bội số `10g` (tối thiểu `10`).
2. **`formatFriendlyUnit(amount, unitCategory)`:**
   - `'protein_meat'`: tính `palms = round1(amount / UNIT_CONSTANTS.PALM_GRAMS_EQUIVALENT)` -> `"${palms} lòng bàn tay (${amount}g)"` (VD: `120g` -> `"1 lòng bàn tay (120g)"`, `180g` -> `"1.5 lòng bàn tay (180g)"`).
   - `'carb_rice'`: nếu `amount >= 100 && amount < 135` trả `"1 chén lưng cơm (${amount}g)"`; ngược lại tính `bowls = round1(amount / UNIT_CONSTANTS.RICE_BOWL_GRAMS_EQUIVALENT)` -> `"${bowls} chén cơm (${amount}g)"`.
   - `'egg'`: `"${Math.max(1, Math.round(amount))} quả trứng nguyên lòng đỏ"`.
   - `'fat_oil'`: `spoons = round1(amount / UNIT_CONSTANTS.FAT_SPOON_STEP_ML)` -> `"${spoons} thìa cà phê dầu (${amount}ml)"`.
   - `'veggie' | 'other'`: `"${amount}g"`.

### Test Cases (TC-06 .. TC-09) — `unit-converter.test.ts`
- **TC-06:** Co giãn khẩu phần thịt/cá theo `targetCalories` so với `REFERENCE_BASE_CALORIES` (1750 kcal), làm tròn bội số `MEAT_ROUND_STEP_G` (10g) và khóa sàn `MIN_MEAT_GRAMS` (50g).
- **TC-07:** Quy đổi thịt/cá sang lòng bàn tay (`PALM_GRAMS_EQUIVALENT = 120g`) với cả số nguyên và số thập phân 0.5 (`120g` -> `"1 lòng bàn tay (120g)"`, `180g` -> `"1.5 lòng bàn tay (180g)"`).
- **TC-08:** Quy đổi cơm sang chén lưng / chén đầy (`RICE_BOWL_GRAMS_EQUIVALENT = 150g`, VD: `120g` -> `"1 chén lưng cơm (120g)"`, `150g` -> `"1 chén cơm (150g)"`, `225g` -> `"1.5 chén cơm (225g)"`).
- **TC-09:** Quy đổi trứng nguyên lòng đỏ và dầu ăn theo `FAT_SPOON_STEP_ML` (5ml) (`10ml` -> `"2 thìa cà phê dầu (10ml)"`).

---

## Module 3: `src/core/meal-matcher.ts`

### Hàm & Hành vi
1. **`generateWeeklyPlan(options: GenerateWeeklyPlanOptions): WeeklyPlanResult`:**
   - Sinh thực đơn 7 ngày (`dayIndex: 0..6`, Thứ 2–Thứ 4 thuộc `batch: 1`, Thứ 5–Chủ Nhật thuộc `batch: 2`), mỗi ngày 4 bữa (`breakfast`, `lunch`, `snack`, `dinner`).
   - Lọc theo `cookingStyle` (nếu khác `'all'`) và loại trừ `excludedFoodIds`.
   - Nếu kho của bất kỳ bữa nào bị rỗng sau lọc, trả ngay `{ status: ERROR_CODES.EMPTY_FOOD_POOL, missingMealType }`.
   - Với bữa `lunch`, ưu tiên chọn món có `isDryForLunch === true` (nếu pool bữa trưa có món khô).
   - Chống trùng món trong 3 ngày liên tiếp; nếu pool bữa đó có ít hơn 3 món, tự động nới lỏng điều kiện trùng lặp để không bao giờ lặp vô tận.
   - Tự co giãn calo/macro và nguyên liệu theo `targetCalories / REFERENCE_BASE_CALORIES` và gắn `friendlyDisplay` qua `formatFriendlyUnit`.
2. **`swapMealSlots(dayPlan: DayMealPlan, fromIndex: number, toIndex: number): DayMealPlan`:**
   - Trả về `DayMealPlan` mới (bất biến — không mutate đầu vào), hoán đổi món ăn giữa 2 vị trí `fromIndex` và `toIndex` trong ngày, giữ nguyên `slotType` của slot hoặc đổi món theo yêu cầu hiển thị mà vẫn bảo toàn tổng calo ngày.
3. **`buildGroceryList(days: DayMealPlan[], options: BuildGroceryOptions): GroceryItem[]`:**
   - Gộp nguyên liệu trùng `ingredientId` theo chế độ:
     - `'weekly_1'`: tất cả 7 ngày gộp vào `batch: 1`.
     - `'split_2'`: ngày `0..2` vào `batch: 1`, ngày `3..6` vào `batch: 2` (tách item theo `ingredientId + batch`).
     - `'custom_days'`: chỉ tổng hợp các ngày trong `selectedDayIndices`.
   - Áp dụng `customPrices[ingredientId]` nếu có thay cho `pricePerUnitVnd` mặc định để tính `estimatedCostVnd = Math.round(totalAmount * unitPriceVnd)`.

### Test Cases (TC-10 .. TC-13) — `meal-matcher.test.ts`
- **TC-10:** Sinh thực đơn 7 ngày chuẩn: lọc đúng `cookingStyle`, không chứa `excludedFoodIds`, ưu tiên món `isDryForLunch: true` cho bữa trưa, và không lặp cùng món trong 3 ngày liên tiếp khi pool >= 3 món.
- **TC-11:** Empty Pool Guard: khi xóa/ẩn hết toàn bộ món của 1 bữa (VD: `breakfast`), trả về `{ status: ERROR_CODES.EMPTY_FOOD_POOL, missingMealType: 'breakfast' }` thay vì ném lỗi.
- **TC-12:** Anti-Infinite-Loop Guard: khi một bữa chỉ còn đúng 1 hoặc 2 món hợp lệ, vẫn sinh đủ 7 ngày ngay lập tức, không treo vòng lặp.
- **TC-13:** Đổi buổi ăn trong ngày (`swapMealSlots`) bất biến & Gộp danh sách đi chợ (`buildGroceryList`) hỗ trợ `'weekly_1'`, `'split_2'`, `'custom_days'` cùng tùy chỉnh đơn giá `customPrices`.

---

## Module 4: `src/core/quota-engine.ts`

### Hàm & Hành vi
1. **`checkProAccess(wallet: WalletState | null, nowIso: string, options?: { earlyBirdFreeMode?: boolean }): ProAccessStatus`:**
   - Nếu `earlyBirdFreeMode === true`: `{ hasProAccess: true, source: 'early_bird', daysRemaining: PRO_UNLOCK_DURATION_DAYS }`.
   - Nếu `wallet === null`: `{ hasProAccess: false, source: 'expired', daysRemaining: 0, errorCode: ERROR_CODES.WALLET_NOT_FOUND }`.
   - Nếu `wallet.proExpiresAt` còn hạn (`now < proExpiresAt`): trả `source: 'pro_points'` kèm `daysRemaining` làm tròn lên.
   - Nếu đang trong `TRIAL_DAYS` (7 ngày) kể từ `trialStartedAt`: trả `source: 'reverse_trial'` kèm `daysRemaining`.
   - Ngược lại: `{ hasProAccess: false, source: 'expired', daysRemaining: 0 }`.
2. **`rewardAdWatch(wallet: WalletState | null, nowIso: string): WalletMutationResult`:**
   - Nếu `wallet === null`: `{ ok: false, errorCode: ERROR_CODES.WALLET_NOT_FOUND }`.
   - Reset `monthlyAdPoints` về 0 nếu sang tháng mới (`YYYY-MM !== wallet.adMonthKey`); reset `dailyAdCount` về 0 nếu sang ngày mới (`YYYY-MM-DD !== wallet.lastAdDateKey`).
   - Nếu `monthlyAdPoints >= MONTHLY_AD_CAP_POINTS` (300): trả `{ ok: false, errorCode: ERROR_CODES.MONTHLY_AD_CAP_REACHED, wallet }`.
   - Điểm thưởng: lượt đầu trong ngày (`dailyAdCount === 0`) cộng `FIRST_DAILY_AD_POINTS` (10đ), lượt sau cộng `NEXT_DAILY_AD_POINTS` (3đ), không vượt quá `MONTHLY_AD_CAP_POINTS` (nếu phần dư tháng còn ít hơn thì cắt đúng trần).
3. **`rewardReferral(wallet: WalletState | null): WalletMutationResult`:**
   - Nếu `wallet === null`: `{ ok: false, errorCode: ERROR_CODES.WALLET_NOT_FOUND }`.
   - Cộng thẳng `REFERRAL_BONUS_POINTS` (30đ) vào `pointsBalance` (không bị chặn bởi `MONTHLY_AD_CAP_POINTS`).
4. **`redeemProUnlock(wallet: WalletState | null, nowIso: string): WalletMutationResult`:**
   - Nếu `wallet === null`: `{ ok: false, errorCode: ERROR_CODES.WALLET_NOT_FOUND }`.
   - Nếu `pointsBalance < PRO_UNLOCK_COST_POINTS` (300): `{ ok: false, errorCode: ERROR_CODES.INSUFFICIENT_POINTS, wallet }`.
   - Đủ điểm: trừ `PRO_UNLOCK_COST_POINTS`, gia hạn `proExpiresAt` thêm `PRO_UNLOCK_DURATION_DAYS` (30 ngày) tính từ `max(now, currentProExpiresAt)`.

### Test Cases (TC-14 .. TC-17) — `quota-engine.test.ts`
- **TC-14:** Reverse Trial 7 ngày (`TRIAL_DAYS`): ngày thứ 1 và ngày thứ 7 còn quyền Pro (`reverse_trial`), sang ngày thứ 8 hết hạn (`expired`); khi bật `earlyBirdFreeMode: true` luôn mở khóa (`early_bird`).
- **TC-15:** Xem quảng cáo tích điểm theo ngày: lượt đầu `+FIRST_DAILY_AD_POINTS` (10đ), lượt thứ 2 và 3 cùng ngày `+NEXT_DAILY_AD_POINTS` (3đ), qua ngày hôm sau tự reset lại `+10đ`.
- **TC-16:** Khóa trần quảng cáo tháng `MONTHLY_AD_CAP_POINTS` (300đ) trả về `ERROR_CODES.MONTHLY_AD_CAP_REACHED`, nhưng mời bạn bè `rewardReferral` vẫn cộng `+REFERRAL_BONUS_POINTS` (30đ) bình thường.
- **TC-17:** Quy đổi mở khóa Pro (`redeemProUnlock`): ví `null` trả `ERROR_CODES.WALLET_NOT_FOUND`, thiếu điểm trả `ERROR_CODES.INSUFFICIENT_POINTS`, đủ 300đ trừ đúng `PRO_UNLOCK_COST_POINTS` và gia hạn thêm `PRO_UNLOCK_DURATION_DAYS` (30 ngày).
