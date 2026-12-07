import { describe, expect, it, vi } from 'vitest';
import { CLOUD_MEAL_MEDIA_CONSTANTS } from '../../core/cloud-meal-media';
import {
  createSupabaseMealMediaAdapter,
  type SupabaseStorageClientLike,
} from '../supabase-meal-media';

describe('supabase-meal-media adapter', () => {
  it('trả về unconfigured và không gọi clientFactory khi chưa cấu hình env', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseMealMediaAdapter({
      url: '',
      anonKey: '',
      clientFactory,
    });

    expect(adapter.isConfigured()).toBe(false);
    const blob = new Blob(['webp'], { type: 'image/webp' });

    expect(await adapter.uploadMealImage('user-1', 'custom_1', blob)).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
    });
    expect(await adapter.downloadMealImage('user-1/custom_1.webp')).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
    });
    expect(await adapter.deleteMealImage('user-1/custom_1.webp')).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
    });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('trả về offline và không gọi clientFactory khi thiết bị ngoại tuyến', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseMealMediaAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => false,
      clientFactory,
    });

    const blob = new Blob(['webp'], { type: 'image/webp' });
    expect(await adapter.uploadMealImage('user-1', 'custom_1', blob)).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(await adapter.downloadMealImage('user-1/custom_1.webp')).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(await adapter.deleteMealImage('user-1/custom_1.webp')).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('uploadMealImage tải WebP lên đúng bucket meal-images và đường dẫn <userId>/<foodId>.webp', async () => {
    const upload = vi
      .fn()
      .mockResolvedValueOnce({ data: { path: 'u-1/custom_1.webp' }, error: null })
      .mockRejectedValueOnce(new Error('Failed to fetch'));
    const from = vi.fn(() => ({
      upload,
      download: vi.fn(),
      remove: vi.fn(),
    }));
    const mockClient: SupabaseStorageClientLike = { storage: { from } };

    const adapter = createSupabaseMealMediaAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const blob = new Blob(['webp-data'], { type: 'image/webp' });
    const okRes = await adapter.uploadMealImage('u-1', 'custom_1', blob);
    expect(okRes).toEqual({ ok: true, path: 'u-1/custom_1.webp' });
    expect(from).toHaveBeenCalledWith(CLOUD_MEAL_MEDIA_CONSTANTS.BUCKET_NAME);
    expect(upload).toHaveBeenCalledWith('u-1/custom_1.webp', blob, {
      contentType: 'image/webp',
      cacheControl: CLOUD_MEAL_MEDIA_CONSTANTS.CACHE_CONTROL_SECONDS,
      upsert: true,
    });

    const offlineRes = await adapter.uploadMealImage('u-1', 'custom_1', blob);
    expect(offlineRes).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
    });
  });

  it('downloadMealImage trả về blob, ánh xạ 404 sang not_found và lỗi mạng sang offline', async () => {
    const expectedBlob = new Blob(['remote-webp'], { type: 'image/webp' });
    const download = vi
      .fn()
      .mockResolvedValueOnce({ data: expectedBlob, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Object not found', statusCode: 404 } })
      .mockRejectedValueOnce(new Error('NetworkError when attempting to fetch resource.'));
    const from = vi.fn(() => ({
      upload: vi.fn(),
      download,
      remove: vi.fn(),
    }));

    const adapter = createSupabaseMealMediaAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => ({ storage: { from } }),
    });

    const okRes = await adapter.downloadMealImage('u-1/custom_1.webp');
    expect(okRes).toEqual({ ok: true, blob: expectedBlob });
    expect(download).toHaveBeenCalledWith('u-1/custom_1.webp');

    const notFoundRes = await adapter.downloadMealImage('u-1/missing.webp');
    expect(notFoundRes).toEqual({
      ok: false,
      reason: 'not_found',
      error: 'Object not found',
    });

    const offlineRes = await adapter.downloadMealImage('u-1/custom_1.webp');
    expect(offlineRes).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
    });
  });

  it('deleteMealImage xóa file trên Storage, xem 404 là idempotent ok:true và ánh xạ lỗi mạng sang offline', async () => {
    const remove = vi
      .fn()
      .mockResolvedValueOnce({ data: [{}], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Object not found', statusCode: 404 } })
      .mockRejectedValueOnce(new Error('Failed to fetch'));
    const from = vi.fn(() => ({
      upload: vi.fn(),
      download: vi.fn(),
      remove,
    }));

    const adapter = createSupabaseMealMediaAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => ({ storage: { from } }),
    });

    expect(await adapter.deleteMealImage('u-1/custom_1.webp')).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith(['u-1/custom_1.webp']);

    expect(await adapter.deleteMealImage('u-1/already-gone.webp')).toEqual({ ok: true });

    expect(await adapter.deleteMealImage('u-1/custom_1.webp')).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
    });
  });
});
