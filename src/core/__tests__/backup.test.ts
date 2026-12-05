import { describe, expect, it } from 'vitest';
import { BACKUP_CONSTANTS } from '../../config/constants';
import { createDefaultAppState } from '../../storage/app-storage';
import { createBackupPayload } from '../backup';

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
