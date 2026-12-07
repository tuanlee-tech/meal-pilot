import React, { useMemo } from 'react';
import { RefreshIcon } from '../../components/ui';
import { formatSyncStatusView } from '../../core/cloud-sync-status';
import { useActiveAppStore } from '../../store/useAppStore';

export default function AccountSyncBar({ isActive = true }: { isActive?: boolean }) {
  const syncStatus = useActiveAppStore((s) => s.syncStatus, isActive);
  const lastSyncedAt = useActiveAppStore((s) => s.lastSyncedAt, isActive);
  const syncError = useActiveAppStore((s) => s.syncError, isActive);
  const syncPending = useActiveAppStore((s) => s.syncPending, isActive);
  const authConfigured = useActiveAppStore((s) => s.authConfigured, isActive);
  const authBusy = useActiveAppStore((s) => s.authBusy, isActive);
  const syncNow = useActiveAppStore((s) => s.syncNow, isActive);

  const syncStatusView = useMemo(
    () =>
      formatSyncStatusView({
        status: syncStatus,
        lastSyncedAt,
        syncError,
        syncPending,
        configured: authConfigured,
      }),
    [syncStatus, lastSyncedAt, syncError, syncPending, authConfigured],
  );

  return (
    <div className="fm-account-sync-bar">
      <div className="fm-sync-meta">
        <span className={`fm-sync-badge is-${syncStatusView.tone}`}>
          <span className="fm-sync-dot" aria-hidden="true" />
          <span>{syncStatusView.label}</span>
        </span>
        <span className="fm-sync-detail">{syncStatusView.detail}</span>
      </div>
      <button
        type="button"
        className="fm-btn-soft fm-sync-now-btn"
        disabled={syncStatus === 'syncing' || authBusy}
        onClick={() => void syncNow()}
      >
        <RefreshIcon size={14} />
        <span>Đồng bộ ngay</span>
      </button>
    </div>
  );
}
