import { COOKING_VIDEO_CONSTANTS } from '../config/constants';
import type { FoodItem } from '../types/domain';

const YOUTUBE_VIDEO_ID_PATTERN = new RegExp(
  `^[a-zA-Z0-9_-]{${COOKING_VIDEO_CONSTANTS.YOUTUBE_VIDEO_ID_LENGTH}}$`,
);

export interface ResolvedMealCookingVideo {
  videoId: string | null;
  embedUrl: string | null;
  searchUrl: string;
}

function isValidYouTubeVideoId(candidate: string | null | undefined): candidate is string {
  return Boolean(candidate && YOUTUBE_VIDEO_ID_PATTERN.test(candidate));
}

function extractFirstPathSegment(pathname: string, prefix: string): string | null {
  if (!pathname.startsWith(prefix)) {
    return null;
  }
  const rest = pathname.slice(prefix.length);
  const segment = rest.split('/')[0] ?? '';
  return segment || null;
}

/**
 * Tách YouTube Video ID từ 4 dạng URL chuẩn (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`).
 * Trả về `null` nếu URL không thuộc YouTube hoặc Video ID không hợp lệ.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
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

  if (!COOKING_VIDEO_CONSTANTS.YOUTUBE_ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  if (COOKING_VIDEO_CONSTANTS.YOUTUBE_SHORT_HOSTS.includes(host)) {
    const candidate = extractFirstPathSegment(parsed.pathname, '/');
    return isValidYouTubeVideoId(candidate) ? candidate : null;
  }

  if (!COOKING_VIDEO_CONSTANTS.YOUTUBE_STANDARD_HOSTS.includes(host)) {
    return null;
  }

  if (parsed.pathname === COOKING_VIDEO_CONSTANTS.YOUTUBE_WATCH_PATH) {
    const candidate = parsed.searchParams.get(COOKING_VIDEO_CONSTANTS.YOUTUBE_WATCH_QUERY_KEY);
    return isValidYouTubeVideoId(candidate) ? candidate : null;
  }

  const shortsId = extractFirstPathSegment(
    parsed.pathname,
    COOKING_VIDEO_CONSTANTS.YOUTUBE_SHORTS_PREFIX,
  );
  if (shortsId) {
    return isValidYouTubeVideoId(shortsId) ? shortsId : null;
  }

  const embedId = extractFirstPathSegment(
    parsed.pathname,
    COOKING_VIDEO_CONSTANTS.YOUTUBE_EMBED_PREFIX,
  );
  if (embedId) {
    return isValidYouTubeVideoId(embedId) ? embedId : null;
  }

  return null;
}

/**
 * Dựng URL nhúng phát nội tuyến từ domain `youtube-nocookie.com`.
 */
export function buildYouTubeEmbedUrl(videoId: string): string {
  return `${COOKING_VIDEO_CONSTANTS.YOUTUBE_EMBED_BASE_URL}${videoId}?${COOKING_VIDEO_CONSTANTS.YOUTUBE_EMBED_QUERY}`;
}

/**
 * Dựng URL tìm kiếm YouTube cho `<tên món> cách làm`.
 */
export function buildYouTubeSearchUrl(foodName: string): string {
  const url = new URL(COOKING_VIDEO_CONSTANTS.YOUTUBE_SEARCH_BASE_URL);
  const query = `${foodName.trim()} ${COOKING_VIDEO_CONSTANTS.YOUTUBE_SEARCH_SUFFIX}`.trim();
  url.searchParams.set(COOKING_VIDEO_CONSTANTS.YOUTUBE_SEARCH_QUERY_PARAM, query);
  return url.toString();
}

/**
 * Tra cứu động `videoUrl` của món ăn theo `foodId` từ Kho món.
 */
export function resolveMealCookingVideo(
  foodId: string,
  foodName: string,
  foodPool: readonly FoodItem[],
): ResolvedMealCookingVideo {
  const matchedFood = foodPool.find((item) => item.id === foodId);
  const videoId = matchedFood?.videoUrl ? extractYouTubeVideoId(matchedFood.videoUrl) : null;

  return {
    videoId,
    embedUrl: videoId ? buildYouTubeEmbedUrl(videoId) : null,
    searchUrl: buildYouTubeSearchUrl(foodName),
  };
}
