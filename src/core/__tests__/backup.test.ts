import { describe, expect, it } from 'vitest';
import { BACKUP_CONSTANTS, BACKUP_ERROR_CODES, BACKUP_ERROR_MESSAGES } from '../../config/constants';
import { createDefaultAppState } from '../../storage/app-storage';
import { createBackupPayload, parseBackupPayload } from '../backup';

describe('createBackupPayload', () => {
  it('tạo chuỗi JSON có envelope chuẩn và tên file theo ngày ISO', () => {
    const state = {
      ...createDefaultAppState(),
      gasUrl: 'https://script.google.com/macros/s/test-deploy-id/exec',
    };
    const exportedAt = '2026-12-05T10:30:00.000Z';

    const payload = createBackupPayload(state, exportedAt);

    expect(payload.filename).toBe('mealpilot-backup-2026-12-05.json');
    expect(payload.exportedAt).toBe(exportedAt);

    const parsed = JSON.parse(payload.json);
    expect(parsed).toEqual({
      app: BACKUP_CONSTANTS.APP_ID,
      backupVersion: BACKUP_CONSTANTS.VERSION,
      exportedAt,
      state,
    });
    expect(parsed.state.gasUrl).toBe('https://script.google.com/macros/s/test-deploy-id/exec');
  });

  it('tạo tên file đúng định dạng YYYY-MM-DD khi truyền timestamp có múi giờ', () => {
    const state = createDefaultAppState();
    const exportedAt = '2026-01-09T23:45:00+07:00';

    const payload = createBackupPayload(state, exportedAt);

    expect(payload.filename).toBe('mealpilot-backup-2026-01-09.json');
  });
});

describe('parseBackupPayload', () => {
  it('round-trip xuất Bản sao lưu rồi đọc lại cho ra trạng thái tương đương hoàn toàn', () => {
    const state = {
      ...createDefaultAppState(),
      gasUrl: 'https://script.google.com/macros/s/roundtrip-id/exec',
      earlyBirdFreeMode: true,
      themeMode: 'light' as const,
      customPrices: { ing_1: 120 },
    };
    const payload = createBackupPayload(state, '2026-12-06T08:00:00.000Z');

    const result = parseBackupPayload(payload.json);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state).toEqual(state);
    }
  });

  it('trả về INVALID_JSON khi chuỗi không phải JSON hợp lệ', () => {
    const result = parseBackupPayload('{not valid json');

    expect(result).toEqual({
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_JSON,
      message: BACKUP_ERROR_MESSAGES.INVALID_JSON,
    });
  });

  it('trả về INVALID_APP khi file JSON không thuộc ứng dụng mealpilot', () => {
    const otherAppPayload = JSON.stringify({
      app: 'other-fitness-app',
      backupVersion: BACKUP_CONSTANTS.VERSION,
      exportedAt: '2026-12-06T08:00:00.000Z',
      state: createDefaultAppState(),
    });

    const result = parseBackupPayload(otherAppPayload);

    expect(result).toEqual({
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_APP,
      message: BACKUP_ERROR_MESSAGES.INVALID_APP,
    });
  });

  it('trả về INVALID_APP khi root JSON là mảng hoặc null thay vì object', () => {
    expect(parseBackupPayload('[]')).toEqual({
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_APP,
      message: BACKUP_ERROR_MESSAGES.INVALID_APP,
    });
    expect(parseBackupPayload('null')).toEqual({
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_APP,
      message: BACKUP_ERROR_MESSAGES.INVALID_APP,
    });
  });

  it('trả về NEWER_VERSION với thông báo chính xác khi backupVersion lớn hơn phiên bản hỗ trợ', () => {
    const futurePayload = JSON.stringify({
      app: BACKUP_CONSTANTS.APP_ID,
      backupVersion: BACKUP_CONSTANTS.VERSION + 1,
      exportedAt: '2026-12-06T08:00:00.000Z',
      state: createDefaultAppState(),
    });

    const result = parseBackupPayload(futurePayload);

    expect(result).toEqual({
      ok: false,
      errorCode: BACKUP_ERROR_CODES.NEWER_VERSION,
      message: 'Bản sao lưu từ phiên bản mới hơn',
    });
  });

  it('trả về INVALID_SCHEMA khi backupVersion nhỏ hơn 1 hoặc không phải số nguyên', () => {
    for (const badVersion of [0, -1, 1.5, '1', null]) {
      const payload = JSON.stringify({
        app: BACKUP_CONSTANTS.APP_ID,
        backupVersion: badVersion,
        exportedAt: '2026-12-06T08:00:00.000Z',
        state: createDefaultAppState(),
      });

      expect(parseBackupPayload(payload)).toEqual({
        ok: false,
        errorCode: BACKUP_ERROR_CODES.INVALID_SCHEMA,
        message: BACKUP_ERROR_MESSAGES.INVALID_SCHEMA,
      });
    }
  });

  it('trả về INVALID_SCHEMA khi state thiếu trường bắt buộc hoặc sai kiểu Zod', () => {
    const badStatePayload = JSON.stringify({
      app: BACKUP_CONSTANTS.APP_ID,
      backupVersion: BACKUP_CONSTANTS.VERSION,
      exportedAt: '2026-12-06T08:00:00.000Z',
      state: { schemaVersion: 1, profile: { weightKg: -5 } },
    });

    const result = parseBackupPayload(badStatePayload);

    expect(result).toEqual({
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_SCHEMA,
      message: BACKUP_ERROR_MESSAGES.INVALID_SCHEMA,
    });
  });

  it('khôi phục an toàn Bản sao lưu JSON cũ thiếu baselineCheckpoint & metabolicAdjustment', () => {
    const legacyState = { ...createDefaultAppState() } as Record<string, unknown>;
    delete legacyState.baselineCheckpoint;
    delete legacyState.metabolicAdjustment;
    const legacyBackup = JSON.stringify({
      app: BACKUP_CONSTANTS.APP_ID,
      backupVersion: BACKUP_CONSTANTS.VERSION,
      exportedAt: '2026-12-06T08:00:00.000Z',
      state: legacyState,
    });

    const result = parseBackupPayload(legacyBackup);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.baselineCheckpoint).toBeNull();
      expect(result.state.metabolicAdjustment).toEqual({
        deltaCalories: 0,
        lastRecalibratedAt: null,
        referenceWeightKg: null,
        referenceBodyFatPct: null,
      });
    }
  });
});
