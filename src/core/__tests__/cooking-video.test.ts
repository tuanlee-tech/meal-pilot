import { describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import type { FoodItem } from '../../types/domain';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeSearchUrl,
  extractYouTubeVideoId,
  resolveMealCookingVideo,
} from '../cooking-video';

describe('cooking-video (YouTube URL parser & food pool lookup)', () => {
  it('tách đúng Video ID từ 4 dạng URL YouTube hợp lệ kèm tham số query phụ', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s&ab_channel=Test')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractYouTubeVideoId('https://m.youtube.com/watch?v=abc_123-XYZ')).toBe('abc_123-XYZ');
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?si=share123&t=10')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/9bZkp7q19f0?feature=share')).toBe(
      '9bZkp7q19f0',
    );
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/jNQXAC9IVRw?autoplay=1')).toBe(
      'jNQXAC9IVRw',
    );
  });

  it('từ chối URL không thuộc YouTube, scheme nguy hiểm, chuỗi rỗng và Video ID không hợp lệ', () => {
    expect(extractYouTubeVideoId('')).toBeNull();
    expect(extractYouTubeVideoId('   ')).toBeNull();
    expect(extractYouTubeVideoId('not a url')).toBeNull();
    expect(extractYouTubeVideoId('javascript:alert(1)')).toBeNull();
    expect(extractYouTubeVideoId('https://vimeo.com/123456789')).toBeNull();
    expect(extractYouTubeVideoId('https://www.tiktok.com/@chef/video/12345678901')).toBeNull();
    expect(extractYouTubeVideoId('https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYouTubeVideoId('https://evilyoutube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=too_short')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=way_too_long_123')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/results?search_query=pho')).toBeNull();
  });

  it('dựng đúng URL nhúng youtube-nocookie.com có playsinline=1 và URL tìm kiếm YouTube', () => {
    const embedUrl = buildYouTubeEmbedUrl('dQw4w9WgXcQ');
    expect(embedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0');

    const searchUrl = buildYouTubeSearchUrl('Ức gà áp chảo');
    expect(searchUrl).toBe(
      'https://www.youtube.com/results?search_query=%E1%BB%A8c+g%C3%A0+%C3%A1p+ch%E1%BA%A3o+c%C3%A1ch+l%C3%A0m',
    );
  });

  it('tra cứu động videoUrl theo foodId từ Kho món và ưu tiên Món của tôi khi trùng id', () => {
    const customFood: FoodItem = {
      ...(defaultFoodDb[0] as FoodItem),
      id: 'custom_pho_ga',
      name: 'Phở gà nhà làm',
      videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
    };

    const resolvedValid = resolveMealCookingVideo('custom_pho_ga', 'Phở gà nhà làm', [
      customFood,
      ...(defaultFoodDb as FoodItem[]),
    ]);
    expect(resolvedValid).toEqual({
      videoId: 'dQw4w9WgXcQ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0',
      searchUrl:
        'https://www.youtube.com/results?search_query=Ph%E1%BB%9F+g%C3%A0+nh%C3%A0+l%C3%A0m+c%C3%A1ch+l%C3%A0m',
    });

    const resolvedDefault = resolveMealCookingVideo(
      defaultFoodDb[0].id,
      defaultFoodDb[0].name,
      defaultFoodDb as FoodItem[],
    );
    expect(resolvedDefault.videoId).toBeNull();
    expect(resolvedDefault.embedUrl).toBeNull();
    expect(resolvedDefault.searchUrl).toContain('https://www.youtube.com/results?search_query=');
  });

  it('không có món mặc định nào trong food-database.json bị gán sẵn videoUrl giả', () => {
    const withVideo = (defaultFoodDb as FoodItem[]).filter((item) => Boolean(item.videoUrl));
    expect(withVideo).toHaveLength(0);
  });
});
