import { describe, expect, it, vi } from 'vitest';
import { CLOUD_SYNC_CONSTANTS } from '../../config/constants';
import { createDefaultAppState } from '../../storage/app-storage';
import {
  createSupabaseCloudSyncAdapter,
  type SupabaseDbClientLike,
} from '../supabase-cloud-sync';

describe('supabase-cloud-sync adapter', () => {
  it('trả về unconfigured và không gọi clientFactory khi chưa cấu hình env', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseCloudSyncAdapter({
      url: '',
      anonKey: '',
      clientFactory,
    });

    expect(adapter.isConfigured()).toBe(false);
    const pullRes = await adapter.pullSnapshot('user-1');
    expect(pullRes).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: CLOUD_SYNC_CONSTANTS.UNCONFIGURED_MESSAGE,
    });

    const pushRes = await adapter.pushSnapshot('user-1', createDefaultAppState());
    expect(pushRes).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: CLOUD_SYNC_CONSTANTS.UNCONFIGURED_MESSAGE,
    });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('trả về offline khi thiết bị ngoại tuyến và không gọi clientFactory', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseCloudSyncAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => false,
      clientFactory,
    });

    const pullRes = await adapter.pullSnapshot('user-1');
    expect(pullRes).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });

    const pushRes = await adapter.pushSnapshot('user-1', createDefaultAppState());
    expect(pushRes).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('pullSnapshot trả về null khi tài khoản mới chưa có bản ghi và hydrate đúng khi đã có bản ghi', async () => {
    const savedState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    savedState.onboardingCompleted = true;
    savedState.profile.weightKg = 68;

    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({
        data: {
          user_id: 'user-1',
          schema_version: 1,
          state: savedState,
          updated_at: '2026-12-07T11:00:00.000Z',
        },
        error: null,
      });

    const eq = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select, upsert: vi.fn() }));

    const mockClient: SupabaseDbClientLike = { from };
    const adapter = createSupabaseCloudSyncAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const emptyRes = await adapter.pullSnapshot('user-1');
    expect(emptyRes).toEqual({ ok: true, snapshot: null });

    const populatedRes = await adapter.pullSnapshot('user-1');
    expect(populatedRes.ok).toBe(true);
    if (populatedRes.ok) {
      expect(populatedRes.snapshot?.updatedAt).toBe('2026-12-07T11:00:00.000Z');
      expect(populatedRes.snapshot?.state.profile.weightKg).toBe(68);
    }
    expect(from).toHaveBeenCalledWith(CLOUD_SYNC_CONSTANTS.TABLE_NAME);
    expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('pushSnapshot upsert theo user_id và ánh xạ lỗi mạng sang reason offline', async () => {
    const single = vi
      .fn()
      .mockResolvedValueOnce({
        data: { updated_at: '2026-12-07T12:00:00.000Z' },
        error: null,
      })
      .mockRejectedValueOnce(new Error('Failed to fetch'));

    const select = vi.fn(() => ({ single }));
    const upsert = vi.fn(() => ({ select }));
    const from = vi.fn(() => ({ select: vi.fn(), upsert }));

    const adapter = createSupabaseCloudSyncAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => ({ from }),
    });

    const state = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    const okRes = await adapter.pushSnapshot('user-9', state);
    expect(okRes).toEqual({ ok: true, updatedAt: '2026-12-07T12:00:00.000Z' });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-9',
        schema_version: state.schemaVersion,
        state,
      }),
      { onConflict: 'user_id' },
    );

    const offlineRes = await adapter.pushSnapshot('user-9', state);
    expect(offlineRes).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
  });
});
