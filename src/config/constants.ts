/**
 * TRUNG TÂM HẰNG SỐ NGHIỆP VỤ (SINGLE SOURCE OF TRUTH)
 * Nghiêm cấm viết số trần (Magic Numbers) hoặc chuỗi cứng (Magic Strings) trong logic/UI.
 */
export const NUTRITION_CONSTANTS = {
  MIN_SAFE_CALORIES: 1200,
  DEFAULT_DEFICIT_KCAL: 450,
  DEFAULT_BULK_SURPLUS_KCAL: 250,
  PROTEIN_PER_KG_LBM: 2.4,
  MIN_FAT_GRAMS: 40,
  FAT_CALORIE_RATIO: 0.26,
  REFERENCE_BASE_CALORIES: 1750,
  MIN_BODY_FAT_PCT: 8,
  MAX_BODY_FAT_PCT: 55,
  GANPULE_INTERCEPT: 0.1238,
  GANPULE_WEIGHT_COEFF: 0.0481,
  GANPULE_HEIGHT_COEFF: 0.0234,
  GANPULE_AGE_COEFF: 0.0138,
  GANPULE_SEX_MALE: 0.5473,
  GANPULE_SEX_FEMALE: 1.0946,
  MJ_TO_KCAL_DIVISOR: 4.186,
  KATCH_MCARDLE_BASE: 370,
  KATCH_MCARDLE_LBM_COEFF: 21.6,
  BMI_UNDERWEIGHT_MAX: 18.5,
  BMI_NORMAL_MAX: 23.0,
  BMI_OVERWEIGHT_MAX: 25.0,
  DAILY_STEP_PRESETS: [4000, 7000, 10000, 12000] as const,
  PAL_BASE: 1.18,
  PAL_MAX_STEPS_BONUS: 0.25,
  PAL_MAX_WORKOUT_BONUS: 0.15,
  DEFAULT_SEX: 'male' as const,
  DEFAULT_AGE_YEARS: 28,
  MIN_AGE_YEARS: 14,
  MAX_AGE_YEARS: 90,
  DEFAULT_HEIGHT_CM: 172,
  MIN_HEIGHT_CM: 120,
  MAX_HEIGHT_CM: 230,
  DEFAULT_START_WEIGHT_KG: 79,
  DEFAULT_BODY_FAT_PCT: 29.5,
  DEFAULT_DAILY_STEPS: 7000,
  DEFAULT_WORKOUTS_PER_WEEK: 3,
  MAX_WORKOUTS_PER_WEEK: 7,
  DEFAULT_TARGET_WEIGHT_KG: 65,
  SAMPLE_METRIC_ID: 1,
  SAMPLE_METRIC_NOTE_PREFIX: 'Ngày 1 khởi động',
} as const;

export const RECALIBRATION_CONSTANTS = {
  MIN_CYCLE_DAYS: 7,
  ROLLING_WINDOW_DAYS: 7,
  MIN_WEIGH_INS_IN_WINDOW: 3,
  MIN_ADJUSTMENT_STEP_KCAL: 100,
  MAX_ADJUSTMENT_STEP_KCAL: 300,
  ADJUSTMENT_ROUND_STEP_KCAL: 10,
  DAMPING_FACTOR: 0.5,
  KCAL_PER_KG_BODY_WEIGHT: 7700,
  CUT_MIN_WEEKLY_LOSS_PCT: 0.5,
  CUT_MAX_WEEKLY_LOSS_PCT: 0.8,
  BULK_MIN_WEEKLY_GAIN_PCT: 0.25,
  BULK_MAX_WEEKLY_GAIN_PCT: 0.4,
  MAINTAIN_TOLERANCE_WEEKLY_PCT: 0.2,
} as const;

export const UNIT_CONSTANTS = {
  MIN_MEAT_GRAMS: 50,
  MEAT_ROUND_STEP_G: 10,
  PALM_GRAMS_EQUIVALENT: 120,
  RICE_BOWL_GRAMS_EQUIVALENT: 150,
  FAT_SPOON_STEP_ML: 5,
  MACRO_DECIMAL_FACTOR: 10,
} as const;

export const MEAL_STRUCTURE_CONSTANTS = {
  DEFAULT_STRUCTURE: 4 as const,
  SLOTS_BY_STRUCTURE: {
    2: ['lunch', 'dinner'] as const,
    3: ['breakfast', 'lunch', 'dinner'] as const,
    4: ['breakfast', 'lunch', 'snack', 'dinner'] as const,
  },
  BUDGET_RATIOS_BY_STRUCTURE: {
    2: { lunch: 0.52, dinner: 0.48 },
    3: { breakfast: 0.28, lunch: 0.4, dinner: 0.32 },
    4: { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 },
  } as Record<2 | 3 | 4, Partial<Record<'breakfast' | 'lunch' | 'snack' | 'dinner', number>>>,
  EMPTY_MEAL_SLOT_NAME: 'Ăn ngoài / Bỏ trống',
  MIN_MANUAL_INGREDIENT_GRAMS: 1,
  MANUAL_GRAM_STEP: 10,
  MANUAL_ML_STEP: 5,
  MANUAL_PIECE_STEP: 1,
} as const;

export const SELECTIVE_SCALING_CONSTANTS = {
  GRAM_STEP: 10,
  MIN_MEAT_RICE_GRAMS: 50,
  MIN_FLEX_CARB_GRAMS: 20,
  EGG_STEP_PIECE: 1,
  MIN_EGG_PIECES: 1,
  SCALABLE_INGREDIENT_IDS: [
    'ing_potato',
    'ing_sweet_potato',
    'ing_banh_canh',
    'ing_dry_noodle',
    'ing_corn',
    'ing_banana',
  ] as const,
  SCALABLE_NAME_KEYWORDS: [
    'khoai tay',
    'khoai lang',
    'banh canh',
    'mi kho',
    'mi khong chien',
    'mi tuoi',
    'mi trung',
    'vat mi',
    'bap my',
    'hat bap',
    'chuoi',
  ] as const,
  FIXED_NAME_KEYWORDS: [
    'bot bap',
    'bot mi',
    'bot chien',
    'ngu coc',
    'cornflakes',
    'mandu',
    'banh trang',
    'dau hu',
    'sua chua',
    'sua tuoi',
    'pho mai',
    'bo lat',
    'bo dau phong',
    'hat bi',
    'nhung ao',
    'ao vo',
  ] as const,
} as const;

export const QUOTA_CONSTANTS = {
  TRIAL_DAYS: 7,
  PRO_UNLOCK_COST_POINTS: 300,
  PRO_UNLOCK_DURATION_DAYS: 30,
  MONTHLY_AD_CAP_POINTS: 300,
  FIRST_DAILY_AD_POINTS: 10,
  NEXT_DAILY_AD_POINTS: 3,
  REFERRAL_BONUS_POINTS: 30,
} as const;

export const ERROR_CODES = {
  MONTHLY_AD_CAP_REACHED: 'MONTHLY_AD_CAP_REACHED',
  INSUFFICIENT_POINTS: 'INSUFFICIENT_POINTS',
  EMPTY_FOOD_POOL: 'EMPTY_FOOD_POOL',
  WALLET_NOT_FOUND: 'WALLET_NOT_FOUND',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const STORAGE_KEYS = {
  APP_STATE_V1: 'fitmacro_pwa_state_v1',
  SCHEMA_VERSION: 1,
} as const;

export const MEAL_IMAGE_CONSTANTS = {
  PUBLIC_PATH_PREFIX: '/meals/',
  FORMAT_EXTENSION: '.webp',
  LEGACY_EXTENSION: '.png',
  THUMB_INTRINSIC_WIDTH_PX: 160,
  PREVIEW_INTRINSIC_WIDTH_PX: 640,
  LIST_THUMB_DISPLAY_SIZE_PX: 52,
  SPOTLIGHT_THUMB_DISPLAY_SIZE_PX: 68,
  DECODING_MODE: 'async',
  LOADING_EAGER: 'eager',
  LOADING_LAZY: 'lazy',
  FETCH_PRIORITY_HIGH: 'high',
  LOCAL_MEDIA_PREFIX: 'media:',
  INGREDIENT_MEDIA_PREFIX: 'media:ing:',
  INGREDIENT_PUBLIC_PATH_PREFIX: '/ingredients/',
  INGREDIENT_STORAGE_KEY_PREFIX: 'ing--',
  LOCAL_MEDIA_DB_NAME: 'mealpilot-media',
  LOCAL_MEDIA_STORE_NAME: 'meal-images',
  CUSTOM_MAX_DIMENSION_PX: 640,
  CUSTOM_MAX_BYTES: 80 * 1024,
  CUSTOM_WEBP_MIME: 'image/webp',
  CUSTOM_INITIAL_QUALITY: 0.84,
  CUSTOM_MIN_QUALITY: 0.35,
  CUSTOM_QUALITY_STEP: 0.1,
  CUSTOM_MIN_DIMENSION_PX: 256,
  CUSTOM_DIMENSION_SCALE_STEP: 0.85,
  CUSTOM_ACCEPTED_MIME_TYPES: 'image/*',
} as const;

export const PERSISTENCE_CONSTANTS = {
  FALLBACK_YIELD_DELAY_MS: 0,
} as const;

export const UI_TIMING_CONSTANTS = {
  TOAST_AUTO_DISMISS_MS: 2500,
  DICE_ROLL_RESET_MS: 480,
} as const;

export const LAYOUT_PERF_CONSTANTS = {
  GROCERY_DEFERRED_CATEGORY_START_INDEX: 1,
  MEAL_PLAN_DEFERRED_CARD_START_INDEX: 3,
  METRICS_DEFERRED_ROW_START_INDEX: 8,
} as const;

export const PWA_CACHE_CONSTANTS = {
  MEAL_IMAGES_CACHE_NAME: 'mealpilot-meal-images-v1',
  MEAL_IMAGES_MAX_ENTRIES: 60,
  MEAL_IMAGES_MAX_AGE_SECONDS: 30 * 24 * 60 * 60,
  INGREDIENT_IMAGES_CACHE_NAME: 'mealpilot-ingredient-images-v1',
  INGREDIENT_IMAGES_MAX_ENTRIES: 120,
} as const;

export const BACKUP_CONSTANTS = {
  APP_ID: 'mealpilot',
  VERSION: 1,
  MIN_VERSION: 1,
  FILE_PREFIX: 'mealpilot-backup-',
  FILE_EXTENSION: '.json',
  MIME_TYPE: 'application/json',
  SHARE_TITLE: 'Bản sao lưu MealPilot',
  JSON_INDENT_SPACES: 2,
} as const;

export const BACKUP_ERROR_CODES = {
  INVALID_JSON: 'INVALID_JSON',
  INVALID_APP: 'INVALID_APP',
  NEWER_VERSION: 'NEWER_VERSION',
  INVALID_SCHEMA: 'INVALID_SCHEMA',
} as const;

export type BackupErrorCode = (typeof BACKUP_ERROR_CODES)[keyof typeof BACKUP_ERROR_CODES];

export const BACKUP_ERROR_MESSAGES: Record<BackupErrorCode, string> = {
  INVALID_JSON: 'Tệp không phải định dạng JSON hợp lệ',
  INVALID_APP: 'Tệp không phải bản sao lưu của MealPilot',
  NEWER_VERSION: 'Bản sao lưu từ phiên bản mới hơn',
  INVALID_SCHEMA: 'Cấu trúc bản sao lưu không hợp lệ hoặc bị thiếu dữ liệu',
};

export const RECIPE_BOOKMARK_CONSTANTS = {
  ALLOWED_PROTOCOLS: ['https:', 'http:'] as readonly string[],
} as const;

export const CUSTOM_FOOD_CONSTANTS = {
  ID_PREFIX: 'custom_',
  MAX_NAME_LENGTH: 80,
  MIN_CALORIES: 50,
  MAX_CALORIES: 2000,
  MIN_MACRO_GRAMS: 0,
  INGREDIENT_ID_PREFIX: 'ing_custom_',
  MIN_INGREDIENT_AMOUNT: 0,
  MIN_INGREDIENT_PRICE_VND: 0,
  MAX_INGREDIENT_NAME_LENGTH: 80,
} as const;

export const INGREDIENT_CATALOG_CONSTANTS = {
  REF_AMOUNT_WEIGHT_OR_VOLUME: 100 as const,
  REF_AMOUNT_PIECE: 1 as const,
  MAX_CALORIES_PER_REF: 10000,
  EXTRA_ITEM_ID_PREFIX: 'extra_',
  DEFAULT_BUY_AMOUNT_G: 500,
  DEFAULT_BUY_AMOUNT_ML: 500,
  DEFAULT_BUY_AMOUNT_PIECE: 1,
} as const;

export const AUTH_CONSTANTS = {
  GUEST_SCOPE: 'guest',
  USER_SCOPE_PREFIX: 'user:',
  MIN_PASSWORD_LENGTH: 6,
  RESEND_CONFIRMATION_COOLDOWN_SECONDS: 60,
  PASSWORD_RESET_COOLDOWN_SECONDS: 60,
  UNCONFIGURED_MESSAGE:
    'Tính năng đăng nhập hiện chưa sẵn sàng. Bạn vẫn có thể tiếp tục dùng ngay.',
  EMAIL_ALREADY_REGISTERED_MESSAGE:
    'Email này đã có tài khoản (hoặc đã dùng với Google).',
  EMAIL_CONFIRMATION_SENT_MESSAGE:
    'Đã gửi email xác nhận. Hãy kiểm tra hộp thư hoặc Thư rác.',
  EMAIL_CONFIRMATION_RESENT_MESSAGE: 'Đã gửi lại email xác nhận.',
  CONFIRMATION_LINK_EXPIRED_MESSAGE:
    'Liên kết xác nhận đã hết hạn. Vui lòng yêu cầu gửi lại.',
  PASSWORD_RESET_SENT_MESSAGE:
    'Đã gửi liên kết đặt mật khẩu tới email của bạn.',
  PASSWORD_UPDATED_MESSAGE: 'Đã lưu mật khẩu mới.',
  PASSWORD_MISMATCH_MESSAGE: 'Mật khẩu xác nhận chưa khớp.',
} as const;

export const CLOUD_SYNC_CONSTANTS = {
  TABLE_NAME: 'user_app_states',
  DEBOUNCE_MS: 1200,
  SYNC_META_KEY_PREFIX: 'fitmacro_cloud_sync_meta_v1:',
  OFFLINE_MESSAGE: 'Đang ngoại tuyến. Thay đổi sẽ tự đồng bộ khi có mạng.',
  UNCONFIGURED_MESSAGE: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE,
} as const;

export const COMMUNITY_CATALOG_CONSTANTS = {
  PROFILES_TABLE: 'public_profiles',
  FOODS_TABLE: 'community_foods',
  FOOD_VERSIONS_TABLE: 'community_food_versions',
  INGREDIENTS_TABLE: 'community_ingredients',
  INGREDIENT_VERSIONS_TABLE: 'community_ingredient_versions',
  REPORTS_TABLE: 'community_reports',
  AUTO_HIDE_REPORT_THRESHOLD: 3,
  MAX_REPORT_REASON_LENGTH: 200,
  REPORT_REASON_OPTIONS: [
    'Thông tin dinh dưỡng sai lệch',
    'Nội dung không phù hợp',
    'Công thức không rõ ràng',
    'Khác',
  ] as const,
  REPORT_SUCCESS_MESSAGE: 'Đã gửi báo cáo. Cảm ơn bạn đã góp phần giữ sạch Cộng đồng.',
  REPORT_DUPLICATE_MESSAGE: 'Bạn đã báo cáo mục này trước đó.',
  IMAGES_BUCKET_NAME: 'community-images',
  IMAGES_CACHE_CONTROL_SECONDS: '3600',
  QUEUE_KEY_PREFIX: 'fitmacro_community_queue_v1:',
  LOCAL_CACHE_KEY_PREFIX: 'fitmacro_community_food_cache_v1:',
  INGREDIENT_LOCAL_CACHE_KEY_PREFIX: 'fitmacro_community_ingredient_cache_v1:',
  FOOD_ID_PREFIX: 'comm_',
  INGREDIENT_ID_PREFIX: 'comm_ing_',
  MAX_INGREDIENT_KCAL_PER_100G: 900,
  MAX_DISPLAY_NAME_LENGTH: 50,
  DEFAULT_LIST_LIMIT: 50,
  OFFLINE_SHARE_SAVED_MESSAGE: 'Đã lưu món ăn. Sẽ tự đồng bộ lên Cộng đồng khi có mạng.',
  OFFLINE_INGREDIENT_SHARE_SAVED_MESSAGE:
    'Đã lưu nguyên liệu. Sẽ tự đồng bộ lên Cộng đồng khi có mạng.',
  OFFLINE_BROWSE_TITLE: 'Không có kết nối mạng',
  OFFLINE_BROWSE_MESSAGE:
    'Hãy kết nối mạng để duyệt và tìm thêm món từ cộng đồng. Các món bạn đã thêm vào Kho món vẫn dùng được bình thường.',
  OFFLINE_INGREDIENT_BROWSE_MESSAGE:
    'Hãy kết nối mạng để duyệt và tìm thêm nguyên liệu từ cộng đồng. Các nguyên liệu bạn đã thêm vào Kho nguyên liệu vẫn dùng được bình thường.',
  UNCONFIGURED_MESSAGE: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE,
} as const;

export const SWIPE_BACK_CONSTANTS = {
  ACTIVE_AREA_RATIO: 0.5,
  DEFAULT_VIEWPORT_WIDTH_PX: 390,
  MIN_ACTIVE_AREA_PX: 30,
  MAX_ACTIVE_AREA_PX: 320,
  THRESHOLD_PX: 12,
} as const;

export const FORM_SHEET_SWIPE_CONSTANTS = {
  TRIGGER_DISTANCE_PX: 48,
  FLICK_MAX_DURATION_MS: 300,
  FLICK_MIN_DISTANCE_PX: 24,
  RUBBER_BAND_RESISTANCE: 0.35,
  RUBBER_BAND_MAX_OFFSET_PX: 72,
} as const;

