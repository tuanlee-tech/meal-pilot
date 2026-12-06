import { describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import type { FoodItem } from '../../types/domain';
import {
  normalizeRecipeBookmarkUrl,
  resolveMealRecipeBookmark,
} from '../cooking-video';

describe('cooking-video (Recipe Bookmark URL normalizer & food pool lookup)', () => {
  it('chấp nhận và chuẩn hóa các URL http/https đa nền tảng (Facebook Reel, TikTok, YouTube, website)', () => {
    expect(
      normalizeRecipeBookmarkUrl('  https://www.facebook.com/reel/123456789012345  '),
    ).toBe('https://www.facebook.com/reel/123456789012345');

    expect(
      normalizeRecipeBookmarkUrl('https://www.tiktok.com/@chef/video/7123456789012345678'),
    ).toBe('https://www.tiktok.com/@chef/video/7123456789012345678');

    expect(
      normalizeRecipeBookmarkUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    ).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    expect(
      normalizeRecipeBookmarkUrl('https://cookpad.com/vn/cong-thuc/12345'),
    ).toBe('https://cookpad.com/vn/cong-thuc/12345');

    expect(
      normalizeRecipeBookmarkUrl('http://example.com/cong-thuc'),
    ).toBe('http://example.com/cong-thuc');
  });

  it('từ chối chuỗi rỗng, khoảng trắng, chuỗi sai cú pháp và giao thức không an toàn (javascript:, data:)', () => {
    expect(normalizeRecipeBookmarkUrl('')).toBeNull();
    expect(normalizeRecipeBookmarkUrl('   ')).toBeNull();
    expect(normalizeRecipeBookmarkUrl('not a url')).toBeNull();
    expect(normalizeRecipeBookmarkUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeRecipeBookmarkUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('tra cứu động videoUrl theo foodId từ Kho món và ưu tiên Món của tôi khi trùng id', () => {
    const baseFood = defaultFoodDb[0] as FoodItem;
    const customOverride: FoodItem = {
      ...baseFood,
      name: 'Món ghi đè có bookmark',
      videoUrl: 'https://www.facebook.com/reel/999888777',
    };
    const customOnly: FoodItem = {
      ...baseFood,
      id: 'custom_pho_ga',
      name: 'Phở gà nhà làm',
      videoUrl: 'https://www.tiktok.com/@bep/video/111222333',
    };

    const mergedPool: FoodItem[] = [
      customOverride,
      customOnly,
      ...(defaultFoodDb as FoodItem[]),
    ];

    expect(resolveMealRecipeBookmark(baseFood.id, mergedPool)).toBe(
      'https://www.facebook.com/reel/999888777',
    );
    expect(resolveMealRecipeBookmark('custom_pho_ga', mergedPool)).toBe(
      'https://www.tiktok.com/@bep/video/111222333',
    );
    expect(resolveMealRecipeBookmark('non_existent_id', mergedPool)).toBeNull();
  });

  it('trả về null nếu món có videoUrl không hợp lệ hoặc chưa gắn videoUrl', () => {
    const baseFood = defaultFoodDb[0] as FoodItem;
    const invalidBookmarkFood: FoodItem = {
      ...baseFood,
      id: 'custom_invalid_url',
      videoUrl: 'javascript:alert(1)',
    };
    const noBookmarkFood: FoodItem = {
      ...baseFood,
      id: 'custom_no_url',
      videoUrl: undefined,
    };

    expect(resolveMealRecipeBookmark('custom_invalid_url', [invalidBookmarkFood])).toBeNull();
    expect(resolveMealRecipeBookmark('custom_no_url', [noBookmarkFood])).toBeNull();
  });
});
