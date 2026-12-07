export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncStatusView {
  label: string;
  detail: string;
  tone: 'synced' | 'syncing' | 'offline' | 'error' | 'idle';
}

function formatSyncTimeLabel(iso: string | null): string {
  if (!iso) return 'Vừa xong';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Vừa xong';
  return parsed.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Chuẩn hóa nhãn và mô tả trạng thái đồng bộ cho UI thẻ Tài khoản người dùng.
 */
export function formatSyncStatusView(input: {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  syncPending: boolean;
  configured: boolean;
}): SyncStatusView {
  if (!input.configured) {
    return {
      label: 'Ngoại tuyến',
      detail: 'Lưu cục bộ trên thiết bị này',
      tone: 'offline',
    };
  }

  switch (input.status) {
    case 'syncing':
      return {
        label: 'Đang đồng bộ',
        detail: 'Đang lưu thay đổi lên đám mây',
        tone: 'syncing',
      };
    case 'synced':
      return {
        label: 'Đã đồng bộ',
        detail: `Cập nhật lúc ${formatSyncTimeLabel(input.lastSyncedAt)}`,
        tone: 'synced',
      };
    case 'offline':
      return {
        label: 'Ngoại tuyến',
        detail: input.syncPending
          ? 'Đã lưu cục bộ, sẽ tự đồng bộ khi có mạng'
          : 'Đang dùng dữ liệu cục bộ trên thiết bị',
        tone: 'offline',
      };
    case 'error':
      return {
        label: 'Lỗi đồng bộ',
        detail: input.syncError?.trim() || 'Chưa thể đồng bộ. Bấm Đồng bộ ngay để thử lại.',
        tone: 'error',
      };
    default:
      return {
        label: input.syncPending ? 'Chờ đồng bộ' : 'Đã đồng bộ',
        detail: input.syncPending
          ? 'Có thay đổi mới đang chờ đồng bộ'
          : 'Sẵn sàng đồng bộ đa thiết bị',
        tone: input.syncPending ? 'offline' : 'idle',
      };
  }
}
