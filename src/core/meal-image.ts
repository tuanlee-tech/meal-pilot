import { MEAL_IMAGE_CONSTANTS } from '../config/constants';

export type MealImageVariant =
  | {
      kind: 'thumbnail';
      displaySizePx?: number;
      aboveTheFold?: boolean;
    }
  | {
      kind: 'preview';
    };

export interface ResolvedMealImageAttrs {
  src: string;
  srcSet?: string;
  sizes?: string;
  width: number;
  height: number;
  decoding: 'async';
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const LOCAL_MEAL_IMAGE_PATTERN = new RegExp(
  `^${escapeRegExp(MEAL_IMAGE_CONSTANTS.PUBLIC_PATH_PREFIX)}([^/?#]+?)(?:-(?:${MEAL_IMAGE_CONSTANTS.THUMB_INTRINSIC_WIDTH_PX}|${MEAL_IMAGE_CONSTANTS.PREVIEW_INTRINSIC_WIDTH_PX})w)?(?:${escapeRegExp(MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION)}|${escapeRegExp(MEAL_IMAGE_CONSTANTS.LEGACY_EXTENSION)})$`,
  'i',
);

function buildVariantPath(stem: string, widthPx: number): string {
  return `${MEAL_IMAGE_CONSTANTS.PUBLIC_PATH_PREFIX}${stem}-${widthPx}w${MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION}`;
}

/**
 * Dựng thuộc tính ảnh responsive WebP đa kích thước và ưu tiên tải chuẩn Modern Web Guidance.
 */
export function resolveMealImageAttrs(
  imageUrl: string,
  variant: MealImageVariant,
): ResolvedMealImageAttrs {
  const match = LOCAL_MEAL_IMAGE_PATTERN.exec(imageUrl);

  if (variant.kind === 'preview') {
    const previewSize = MEAL_IMAGE_CONSTANTS.PREVIEW_INTRINSIC_WIDTH_PX;
    return {
      src: match ? buildVariantPath(match[1], previewSize) : imageUrl,
      srcSet: undefined,
      sizes: undefined,
      width: previewSize,
      height: previewSize,
      decoding: MEAL_IMAGE_CONSTANTS.DECODING_MODE,
      loading: undefined,
      fetchPriority: undefined,
    };
  }

  const displaySizePx =
    variant.displaySizePx ?? MEAL_IMAGE_CONSTANTS.LIST_THUMB_DISPLAY_SIZE_PX;
  const aboveTheFold = Boolean(variant.aboveTheFold);

  const loading = aboveTheFold
    ? MEAL_IMAGE_CONSTANTS.LOADING_EAGER
    : MEAL_IMAGE_CONSTANTS.LOADING_LAZY;
  const fetchPriority = aboveTheFold
    ? MEAL_IMAGE_CONSTANTS.FETCH_PRIORITY_HIGH
    : undefined;

  if (!match) {
    return {
      src: imageUrl,
      srcSet: undefined,
      sizes: undefined,
      width: displaySizePx,
      height: displaySizePx,
      decoding: MEAL_IMAGE_CONSTANTS.DECODING_MODE,
      loading,
      fetchPriority,
    };
  }

  const stem = match[1];
  const thumbSrc = buildVariantPath(stem, MEAL_IMAGE_CONSTANTS.THUMB_INTRINSIC_WIDTH_PX);
  const previewSrc = buildVariantPath(stem, MEAL_IMAGE_CONSTANTS.PREVIEW_INTRINSIC_WIDTH_PX);

  return {
    src: thumbSrc,
    srcSet: `${thumbSrc} ${MEAL_IMAGE_CONSTANTS.THUMB_INTRINSIC_WIDTH_PX}w, ${previewSrc} ${MEAL_IMAGE_CONSTANTS.PREVIEW_INTRINSIC_WIDTH_PX}w`,
    sizes: `${displaySizePx}px`,
    width: displaySizePx,
    height: displaySizePx,
    decoding: MEAL_IMAGE_CONSTANTS.DECODING_MODE,
    loading,
    fetchPriority,
  };
}

/**
 * Tạo RegExp khớp URL đầy đủ (`url.href`) của ảnh món ăn WebP cho Workbox RegExpRoute.
 */
export function buildMealImagesUrlPattern(): RegExp {
  return new RegExp(
    `${escapeRegExp(MEAL_IMAGE_CONSTANTS.PUBLIC_PATH_PREFIX)}[^/?#]+${escapeRegExp(MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION)}$`,
    'i',
  );
}

/**
 * Tạo RegExp khớp URL đầy đủ (`url.href`) của ảnh nguyên liệu WebP cho Workbox RegExpRoute.
 */
export function buildIngredientImagesUrlPattern(): RegExp {
  return new RegExp(
    `${escapeRegExp(MEAL_IMAGE_CONSTANTS.INGREDIENT_PUBLIC_PATH_PREFIX)}[^/?#]+${escapeRegExp(MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION)}$`,
    'i',
  );
}

/**
 * Chuẩn hóa `imageUrl` khi hydrate từ storage: nâng cấp đường dẫn `/meals/*.png` cũ sang `-160w.webp`.
 */
export function resolvePersistedMealImageUrl(
  persistedUrl: string | undefined,
  canonicalDefaultUrl: string | undefined,
): string | undefined {
  if (!persistedUrl) {
    return canonicalDefaultUrl;
  }
  if (
    persistedUrl.startsWith(MEAL_IMAGE_CONSTANTS.PUBLIC_PATH_PREFIX) &&
    persistedUrl.toLowerCase().endsWith(MEAL_IMAGE_CONSTANTS.LEGACY_EXTENSION)
  ) {
    return canonicalDefaultUrl ?? resolveMealImageAttrs(persistedUrl, { kind: 'thumbnail' }).src;
  }
  return persistedUrl;
}

export interface SquareCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  targetSize: number;
}

/**
 * Tạo khóa lưu trữ cục bộ `media:<foodId>` cho ảnh món ăn tùy chỉnh.
 */
export function buildLocalMealMediaKey(foodId: string): string {
  return `${MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_PREFIX}${foodId.trim()}`;
}

/**
 * Kiểm tra `imageUrl` có phải tham chiếu ảnh cục bộ `media:<foodId>` hay không.
 */
export function isLocalMealMediaRef(imageUrl: string | undefined): imageUrl is string {
  return Boolean(
    imageUrl &&
      imageUrl.startsWith(MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_PREFIX) &&
      imageUrl.length > MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_PREFIX.length,
  );
}

/**
 * Tách `foodId` từ tham chiếu `media:<foodId>`; trả về `null` nếu không hợp lệ.
 */
export function parseLocalMealMediaFoodId(imageUrl: string | undefined): string | null {
  if (!isLocalMealMediaRef(imageUrl)) {
    return null;
  }
  const foodId = imageUrl.slice(MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_PREFIX.length).trim();
  return foodId || null;
}

/**
 * Tạo khóa lưu trữ cục bộ `media:ing:<ingredientId>` cho ảnh thumbnail nguyên liệu.
 */
export function buildLocalIngredientMediaKey(ingredientId: string): string {
  return `${MEAL_IMAGE_CONSTANTS.INGREDIENT_MEDIA_PREFIX}${ingredientId.trim()}`;
}

/**
 * Kiểm tra `imageUrl` có phải tham chiếu ảnh nguyên liệu `media:ing:<id>` hay không.
 */
export function isLocalIngredientMediaRef(imageUrl: string | undefined): imageUrl is string {
  return Boolean(
    imageUrl &&
      imageUrl.startsWith(MEAL_IMAGE_CONSTANTS.INGREDIENT_MEDIA_PREFIX) &&
      imageUrl.length > MEAL_IMAGE_CONSTANTS.INGREDIENT_MEDIA_PREFIX.length,
  );
}

/**
 * Tách `ingredientId` từ tham chiếu cục bộ `media:ing:<ingredientId>`; trả về `null` nếu là ref cloud hoặc không hợp lệ.
 */
export function parseLocalIngredientMediaId(imageUrl: string | undefined): string | null {
  if (!isLocalIngredientMediaRef(imageUrl)) {
    return null;
  }
  const raw = imageUrl.slice(MEAL_IMAGE_CONSTANTS.INGREDIENT_MEDIA_PREFIX.length).trim();
  if (!raw || raw.includes('/')) {
    return null;
  }
  return raw;
}

/**
 * Tính vùng cắt vuông `1:1` tại tâm ảnh và kích thước đích tối đa `maxDimensionPx` (không phóng to ảnh nhỏ).
 */
export function computeSquareCenterCrop(
  width: number,
  height: number,
  maxDimensionPx: number = MEAL_IMAGE_CONSTANTS.CUSTOM_MAX_DIMENSION_PX,
): SquareCropRect {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxDimensionPx) ||
    width <= 0 ||
    height <= 0 ||
    maxDimensionPx <= 0
  ) {
    throw new Error('Kích thước ảnh không hợp lệ để cắt vuông.');
  }
  const sourceSize = Math.min(width, height);
  return {
    sx: Math.floor((width - sourceSize) / 2),
    sy: Math.floor((height - sourceSize) / 2),
    sw: sourceSize,
    sh: sourceSize,
    targetSize: Math.min(sourceSize, Math.floor(maxDimensionPx)),
  };
}
