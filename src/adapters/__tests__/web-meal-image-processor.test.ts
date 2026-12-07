import { describe, expect, it, vi } from 'vitest';
import { MEAL_IMAGE_CONSTANTS } from '../../config/constants';
import {
  processMealImageFile,
  type CanvasRenderBackend,
} from '../web-meal-image-processor';

function makeWebpBlob(sizeBytes: number): Blob {
  return new Blob([new Uint8Array(sizeBytes)], { type: MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME });
}

describe('web-meal-image-processor', () => {
  it('cắt vuông 1:1 tại tâm, thu nhỏ tối đa 640x640 và nén WebP < 80KB, đồng thời giải phóng bitmap', async () => {
    const closeSpy = vi.fn();
    const renderSquareWebp = vi.fn(async (_src, crop) => {
      expect(crop).toEqual({
        sx: 200,
        sy: 0,
        sw: 1200,
        sh: 1200,
        targetSize: 640,
      });
      return makeWebpBlob(24_500);
    });
    const backend: CanvasRenderBackend = {
      decodeImage: vi.fn(async () => ({
        width: 1600,
        height: 1200,
        source: {} as CanvasImageSource,
        close: closeSpy,
      })),
      renderSquareWebp,
    };

    const inputFile = new Blob(['fake-image'], { type: 'image/jpeg' });
    const result = await processMealImageFile(inputFile, { backend });

    expect(result.width).toBe(640);
    expect(result.height).toBe(640);
    expect(result.bytes).toBe(24_500);
    expect(result.mimeType).toBe(MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('tự động giảm chất lượng và kích thước khi ảnh vượt ngưỡng 80KB cho tới khi đạt chuẩn', async () => {
    const closeSpy = vi.fn();
    const calls: Array<{ targetSize: number; quality: number }> = [];
    const backend: CanvasRenderBackend = {
      decodeImage: vi.fn(async () => ({
        width: 1200,
        height: 1200,
        source: {} as CanvasImageSource,
        close: closeSpy,
      })),
      renderSquareWebp: vi.fn(async (_src, crop, quality) => {
        calls.push({ targetSize: crop.targetSize, quality });
        if (crop.targetSize > 550 || quality > 0.5) {
          return makeWebpBlob(95_000);
        }
        return makeWebpBlob(48_000);
      }),
    };

    const inputFile = new Blob(['heavy-image'], { type: 'image/png' });
    const result = await processMealImageFile(inputFile, { backend });

    expect(calls.length).toBeGreaterThan(2);
    expect(result.bytes).toBeLessThan(MEAL_IMAGE_CONSTANTS.CUSTOM_MAX_BYTES);
    expect(result.width).toBeLessThanOrEqual(640);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('từ chối file rỗng, sai định dạng ảnh hoặc ảnh không thể nén dưới 80KB và vẫn gọi close()', async () => {
    await expect(processMealImageFile(new Blob([], { type: 'image/jpeg' }))).rejects.toThrow();
    await expect(
      processMealImageFile(new Blob(['hello'], { type: 'text/plain' })),
    ).rejects.toThrow();

    const closeSpy = vi.fn();
    const alwaysTooBigBackend: CanvasRenderBackend = {
      decodeImage: vi.fn(async () => ({
        width: 1000,
        height: 1000,
        source: {} as CanvasImageSource,
        close: closeSpy,
      })),
      renderSquareWebp: vi.fn(async () => makeWebpBlob(120_000)),
    };

    await expect(
      processMealImageFile(new Blob(['huge'], { type: 'image/jpeg' }), {
        backend: alwaysTooBigBackend,
      }),
    ).rejects.toThrow(/80KB/i);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});
