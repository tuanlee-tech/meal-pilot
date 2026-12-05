import { useCallback } from 'react';
import { createBackupPayload, type BackupExportPayload } from '../../core/backup';
import { extractPersistedState, useAppStore } from '../../store/useAppStore';

export function useBackupRestore() {
  const showToast = useAppStore((s) => s.showToast);

  const createBackup = useCallback((): BackupExportPayload => {
    const persisted = extractPersistedState(useAppStore.getState());
    return createBackupPayload(persisted);
  }, []);

  const notifyBackupExported = useCallback(
    (_filename?: string) => {
      showToast('Đã xuất bản sao lưu JSON!');
    },
    [showToast],
  );

  const notifyBackupError = useCallback(
    (message: string) => {
      showToast(message, 'error');
    },
    [showToast],
  );

  return {
    createBackup,
    notifyBackupExported,
    notifyBackupError,
  };
}
