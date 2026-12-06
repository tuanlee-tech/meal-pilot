import { useCallback } from 'react';
import {
  createBackupPayload,
  parseBackupPayload,
  type BackupExportPayload,
  type ParseBackupResult,
} from '../../core/backup';
import type { PersistedAppState } from '../../storage/app-storage';
import { extractPersistedState, useAppStore } from '../../store/useAppStore';

export function useBackupRestore() {
  const showToast = useAppStore((s) => s.showToast);
  const restoreFromBackup = useAppStore((s) => s.restoreFromBackup);

  const createBackup = useCallback((): BackupExportPayload => {
    const persisted = extractPersistedState(useAppStore.getState());
    return createBackupPayload(persisted);
  }, []);

  const parseBackup = useCallback((rawJson: string): ParseBackupResult => {
    return parseBackupPayload(rawJson);
  }, []);

  const restoreBackup = useCallback(
    (nextState: PersistedAppState) => {
      restoreFromBackup(nextState);
    },
    [restoreFromBackup],
  );

  const notifyBackupExported = useCallback(() => {
    showToast('Đã xuất bản sao lưu JSON!');
  }, [showToast]);

  const notifyBackupError = useCallback(
    (message: string) => {
      showToast(message, 'error');
    },
    [showToast],
  );

  return {
    createBackup,
    parseBackup,
    restoreBackup,
    notifyBackupExported,
    notifyBackupError,
  };
}
