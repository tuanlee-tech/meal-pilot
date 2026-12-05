import { BACKUP_CONSTANTS } from '../config/constants';
import type { PersistedAppState } from '../storage/app-storage';

export interface BackupEnvelope {
  app: typeof BACKUP_CONSTANTS.APP_ID;
  backupVersion: typeof BACKUP_CONSTANTS.VERSION;
  exportedAt: string;
  state: PersistedAppState;
}

export interface BackupExportPayload {
  json: string;
  filename: string;
  exportedAt: string;
}

const ISO_DATE_PREFIX_PATTERN = /^(\d{4}-\d{2}-\d{2})/;

/**
 * Chuẩn hóa tên file Bản sao lưu theo ngày xuất (`mealpilot-backup-YYYY-MM-DD.json`).
 */
export function formatBackupFilename(exportedAtIso: string): string {
  const match = ISO_DATE_PREFIX_PATTERN.exec(exportedAtIso.trim());
  const datePart = match ? match[1] : new Date(exportedAtIso).toISOString().slice(0, 10);
  return `${BACKUP_CONSTANTS.FILE_PREFIX}${datePart}${BACKUP_CONSTANTS.FILE_EXTENSION}`;
}

/**
 * Tạo chuỗi JSON Bản sao lưu theo envelope chuẩn của MealPilot.
 */
export function createBackupPayload(
  state: PersistedAppState,
  exportedAt: string = new Date().toISOString(),
): BackupExportPayload {
  const envelope: BackupEnvelope = {
    app: BACKUP_CONSTANTS.APP_ID,
    backupVersion: BACKUP_CONSTANTS.VERSION,
    exportedAt,
    state,
  };

  return {
    json: JSON.stringify(envelope, null, BACKUP_CONSTANTS.JSON_INDENT_SPACES),
    filename: formatBackupFilename(exportedAt),
    exportedAt,
  };
}
