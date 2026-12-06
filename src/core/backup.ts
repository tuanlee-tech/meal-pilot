import {
  BACKUP_CONSTANTS,
  BACKUP_ERROR_CODES,
  BACKUP_ERROR_MESSAGES,
  type BackupErrorCode,
} from '../config/constants';
import { hydratePersistedAppState, type PersistedAppState } from '../storage/app-storage';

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

export type ParseBackupResult =
  | { ok: true; state: PersistedAppState }
  | { ok: false; errorCode: BackupErrorCode; message: string };

const ISO_DATE_PREFIX_PATTERN = /^(\d{4}-\d{2}-\d{2})/;

function backupParseError(errorCode: BackupErrorCode): ParseBackupResult {
  return {
    ok: false,
    errorCode,
    message: BACKUP_ERROR_MESSAGES[errorCode],
  };
}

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

/**
 * Đọc và kiểm tra tính toàn vẹn của chuỗi JSON Bản sao lưu.
 */
export function parseBackupPayload(rawJson: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return backupParseError(BACKUP_ERROR_CODES.INVALID_JSON);
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return backupParseError(BACKUP_ERROR_CODES.INVALID_APP);
  }

  const record = parsed as Record<string, unknown>;
  if (record.app !== BACKUP_CONSTANTS.APP_ID) {
    return backupParseError(BACKUP_ERROR_CODES.INVALID_APP);
  }

  const version = record.backupVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < BACKUP_CONSTANTS.MIN_VERSION) {
    return backupParseError(BACKUP_ERROR_CODES.INVALID_SCHEMA);
  }

  if (version > BACKUP_CONSTANTS.VERSION) {
    return backupParseError(BACKUP_ERROR_CODES.NEWER_VERSION);
  }

  const hydratedState = hydratePersistedAppState(record.state);
  if (!hydratedState) {
    return backupParseError(BACKUP_ERROR_CODES.INVALID_SCHEMA);
  }

  return {
    ok: true,
    state: hydratedState,
  };
}
