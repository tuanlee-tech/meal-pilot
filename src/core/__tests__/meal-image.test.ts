import { describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import {
  buildLocalMealMediaKey,
  buildMealImagesUrlPattern,
  computeSquareCenterCrop,
  isLocalMealMediaRef,
  parseLocalMealMediaFoodId,
  resolveMealImageAttrs,
  resolvePersistedMealImageUrl,
} from '../meal-image';

describe('meal-image (responsive WebP & priority attributes)', () => {
  it('dựng thuộc tính thumbnail danh sách mặc định 52px với srcset 160w/640w và loading="lazy"', () => {
    const attrs = resolveMealImageAttrs('/meals/food_bf_banh_cuon_ga_6b654223-160w.webp', {
      kind: 'thumbnail',
    });

    expect(attrs).toEqual({
      src: '/meals/food_bf_banh_cuon_ga_6b654223-160w.webp',
      srcSet:
        '/meals/food_bf_banh_cuon_ga_6b654223-160w.webp 160w, /meals/food_bf_banh_cuon_ga_6b654223-640w.webp 640w',
      sizes: '52px',
      width: 52,
      height: 52,
      decoding: 'async',
      loading: 'lazy',
      fetchPriority: undefined,
    });
  });

  it('dựng thuộc tính thumbnail Spotlight 68px above-the-fold với loading="eager" và fetchPriority="high"', () => {
    const attrs = resolveMealImageAttrs('/meals/food_bf_banh_cuon_ga_6b654223-160w.webp', {
      kind: 'thumbnail',
      displaySizePx: 68,
      aboveTheFold: true,
    });

    expect(attrs).toEqual({
      src: '/meals/food_bf_banh_cuon_ga_6b654223-160w.webp',
      srcSet:
        '/meals/food_bf_banh_cuon_ga_6b654223-160w.webp 160w, /meals/food_bf_banh_cuon_ga_6b654223-640w.webp 640w',
      sizes: '68px',
      width: 68,
      height: 68,
      decoding: 'async',
      loading: 'eager',
      fetchPriority: 'high',
    });
  });

  it('chuẩn hóa đường dẫn .png cũ sang -160w.webp và -640w.webp', () => {
    const attrs = resolveMealImageAttrs('/meals/food_bf_banh_cuon_ga_6b654223.png', {
      kind: 'thumbnail',
    });

    expect(attrs).toEqual({
      src: '/meals/food_bf_banh_cuon_ga_6b654223-160w.webp',
      srcSet:
        '/meals/food_bf_banh_cuon_ga_6b654223-160w.webp 160w, /meals/food_bf_banh_cuon_ga_6b654223-640w.webp 640w',
      sizes: '52px',
      width: 52,
      height: 52,
      decoding: 'async',
      loading: 'lazy',
      fetchPriority: undefined,
    });
  });

  it('giữ nguyên URL ngoài nếu không thuộc /meals/, không sinh srcset/sizes nhưng giữ kích thước & loading', () => {
    const attrs = resolveMealImageAttrs('https://cdn.example.com/custom-dish.webp', {
      kind: 'thumbnail',
    });

    expect(attrs).toEqual({
      src: 'https://cdn.example.com/custom-dish.webp',
      srcSet: undefined,
      sizes: undefined,
      width: 52,
      height: 52,
      decoding: 'async',
      loading: 'lazy',
      fetchPriority: undefined,
    });
  });

  it('trả về phiên bản 640x640 sắc nét kèm decoding="async" cho hộp thoại phóng to (preview)', () => {
    const attrs = resolveMealImageAttrs('/meals/Chicken_with_corn_and_rice_a97d37ea-160w.webp', {
      kind: 'preview',
    });

    expect(attrs).toEqual({
      src: '/meals/Chicken_with_corn_and_rice_a97d37ea-640w.webp',
      srcSet: undefined,
      sizes: undefined,
      width: 640,
      height: 640,
      decoding: 'async',
      loading: undefined,
      fetchPriority: undefined,
    });
  });

  it('buildMealImagesUrlPattern khớp URL đầy đủ chứa /meals/*.webp và bỏ qua .png hoặc asset khác', () => {
    const pattern = buildMealImagesUrlPattern();

    expect(pattern.test('https://mealpilot.pages.dev/meals/food_bf_banh_cuon_ga_6b654223-160w.webp')).toBe(
      true,
    );
    expect(pattern.test('https://mealpilot.pages.dev/meals/food_bf_banh_cuon_ga_6b654223-640w.webp')).toBe(
      true,
    );
    expect(pattern.test('https://mealpilot.pages.dev/meals/old.png')).toBe(false);
    expect(pattern.test('https://mealpilot.pages.dev/assets/app.js')).toBe(false);
  });

  it('toàn bộ 24 món có ảnh trong food-database.json đều trỏ tới /meals/*-160w.webp và không còn .png', () => {
    const withImages = defaultFoodDb.filter((item) => Boolean(item.imageUrl));
    expect(withImages).toHaveLength(24);

    for (const item of withImages) {
      expect(item.imageUrl).toMatch(/^\/meals\/[^/?#]+-160w\.webp$/);
      expect(item.imageUrl).not.toMatch(/\.png$/i);
    }
  });

  it('xây dựng và phân tích khóa media:<foodId> cho ảnh cục bộ', () => {
    expect(buildLocalMealMediaKey(' custom_123 ')).toBe('media:custom_123');
    expect(isLocalMealMediaRef('media:custom_123')).toBe(true);
    expect(isLocalMealMediaRef('/meals/a-160w.webp')).toBe(false);
    expect(isLocalMealMediaRef(undefined)).toBe(false);
    expect(parseLocalMealMediaFoodId('media:food_bf_banh_cuon_ga')).toBe('food_bf_banh_cuon_ga');
    expect(parseLocalMealMediaFoodId('media:')).toBeNull();
    expect(parseLocalMealMediaFoodId('/meals/a-160w.webp')).toBeNull();
  });

  it('tính toán cắt vuông 1:1 tại tâm và thu nhỏ tối đa 640px (không phóng to ảnh nhỏ)', () => {
    expect(computeSquareCenterCrop(1600, 1200, 640)).toEqual({
      sx: 200,
      sy: 0,
      sw: 1200,
      sh: 1200,
      targetSize: 640,
    });
    expect(computeSquareCenterCrop(900, 1500, 640)).toEqual({
      sx: 0,
      sy: 300,
      sw: 900,
      sh: 900,
      targetSize: 640,
    });
    expect(computeSquareCenterCrop(400, 300, 640)).toEqual({
      sx: 50,
      sy: 0,
      sw: 300,
      sh: 300,
      targetSize: 300,
    });
    expect(() => computeSquareCenterCrop(0, 300, 640)).toThrow();
    expect(() => computeSquareCenterCrop(300, -10, 640)).toThrow();
    expect(() => computeSquareCenterCrop(Number.NaN, 300, 640)).toThrow();
  });

  it('resolvePersistedMealImageUrl giữ nguyên tham chiếu media:<foodId>', () => {
    expect(
      resolvePersistedMealImageUrl('media:food_bf_banh_cuon_ga', '/meals/food_bf_banh_cuon_ga-160w.webp'),
    ).toBe('media:food_bf_banh_cuon_ga');
  });
});
