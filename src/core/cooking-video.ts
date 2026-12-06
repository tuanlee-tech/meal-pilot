import { RECIPE_BOOKMARK_CONSTANTS } from '../config/constants';
import type { FoodItem } from '../types/domain';

/**
 * Kiểm tra và chuẩn hóa Liên kết công thức đa nền tảng (Facebook Reel, TikTok, YouTube, website...).
 * Chỉ chấp nhận giao thức `http:` hoặc `https:`, trả về `null` nếu rỗng, sai cú pháp hoặc không an toàn.
 */
export function normalizeRecipeBookmarkUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (!RECIPE_BOOKMARK_CONSTANTS.ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
    return null;
  }

  return parsed.toString();
}

/**
 * Tra cứu động Liên kết công thức (`videoUrl`) của món ăn theo `foodId` từ Kho món.
 */
export function resolveMealRecipeBookmark(
  foodId: string,
  foodPool: readonly FoodItem[],
): string | null {
  const matchedFood = foodPool.find((item) => item.id === foodId);
  if (!matchedFood?.videoUrl) {
    return null;
  }
  return normalizeRecipeBookmarkUrl(matchedFood.videoUrl);
}
