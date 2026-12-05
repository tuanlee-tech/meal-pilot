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
  PAL_BASE: 1.18,
  PAL_MAX_STEPS_BONUS: 0.25,
  PAL_MAX_WORKOUT_BONUS: 0.15,
  DEFAULT_SEX: 'male' as const,
  DEFAULT_AGE_YEARS: 28,
  DEFAULT_HEIGHT_CM: 172,
} as const;

export const UNIT_CONSTANTS = {
  MIN_MEAT_GRAMS: 50,
  MEAT_ROUND_STEP_G: 10,
  PALM_GRAMS_EQUIVALENT: 120,
  RICE_BOWL_GRAMS_EQUIVALENT: 150,
  FAT_SPOON_STEP_ML: 5,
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
} as const;

export const BACKUP_CONSTANTS = {
  APP_ID: 'mealpilot',
  VERSION: 1,
  FILE_PREFIX: 'mealpilot-backup-',
  FILE_EXTENSION: '.json',
  MIME_TYPE: 'application/json',
  SHARE_TITLE: 'Bản sao lưu MealPilot',
  JSON_INDENT_SPACES: 2,
} as const;

export const COOKING_VIDEO_CONSTANTS = {
  YOUTUBE_STANDARD_HOSTS: ['youtube.com', 'www.youtube.com', 'm.youtube.com'] as readonly string[],
  YOUTUBE_SHORT_HOSTS: ['youtu.be', 'www.youtu.be'] as readonly string[],
  YOUTUBE_ALLOWED_PROTOCOLS: ['https:', 'http:'] as readonly string[],
  YOUTUBE_WATCH_PATH: '/watch',
  YOUTUBE_WATCH_QUERY_KEY: 'v',
  YOUTUBE_SHORTS_PREFIX: '/shorts/',
  YOUTUBE_EMBED_PREFIX: '/embed/',
  YOUTUBE_VIDEO_ID_LENGTH: 11,
  YOUTUBE_EMBED_BASE_URL: 'https://www.youtube-nocookie.com/embed/',
  YOUTUBE_EMBED_QUERY: 'playsinline=1&rel=0',
  YOUTUBE_SEARCH_BASE_URL: 'https://www.youtube.com/results',
  YOUTUBE_SEARCH_QUERY_PARAM: 'search_query',
  YOUTUBE_SEARCH_SUFFIX: 'cách làm',
} as const;

