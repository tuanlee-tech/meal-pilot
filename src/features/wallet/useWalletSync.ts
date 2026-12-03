import { useMemo, useState } from 'react';
import { checkProAccess } from '../../core/quota-engine';
import { GOOGLE_APPS_SCRIPT_TEMPLATE } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';

export function useWalletSync() {
  const wallet = useAppStore((s) => s.wallet);
  const earlyBirdFreeMode = useAppStore((s) => s.earlyBirdFreeMode);
  const gasUrl = useAppStore((s) => s.gasUrl);
  const profile = useAppStore((s) => s.profile);
  const metrics = useAppStore((s) => s.metrics);
  const themeMode = useAppStore((s) => s.themeMode);
  const osTheme = useAppStore((s) => s.osTheme);

  const watchAdForPoints = useAppStore((s) => s.watchAdForPoints);
  const claimReferralBonus = useAppStore((s) => s.claimReferralBonus);
  const unlockProWithPoints = useAppStore((s) => s.unlockProWithPoints);
  const toggleEarlyBirdPreview = useAppStore((s) => s.toggleEarlyBirdPreview);
  const setGasUrl = useAppStore((s) => s.setGasUrl);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const setOsTheme = useAppStore((s) => s.setOsTheme);
  const showToast = useAppStore((s) => s.showToast);

  const [isSyncing, setIsSyncing] = useState(false);

  const accessStatus = useMemo(
    () =>
      checkProAccess(wallet, new Date().toISOString(), {
        earlyBirdFreeMode,
      }),
    [wallet, earlyBirdFreeMode],
  );

  const pushToGoogleSheet = async () => {
    if (!gasUrl) {
      showToast('Vui lòng dán URL Apps Script (/exec) trước khi đồng bộ', 'info');
      return;
    }
    setIsSyncing(true);
    try {
      await fetch(gasUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, metrics }),
      });
      showToast('Đã đẩy dữ liệu sang Google Sheet thành công!');
    } catch (err) {
      showToast(`Lỗi kết nối Sheet: ${(err as Error).message}`, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const copyAppsScript = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
        showToast('Đã copy mã Code.gs vào bộ nhớ tạm!');
      } else {
        showToast('Trình duyệt không hỗ trợ Clipboard tự động', 'info');
      }
    } catch {
      showToast('Không thể truy cập Clipboard', 'error');
    }
  };

  return {
    wallet,
    accessStatus,
    earlyBirdFreeMode,
    gasUrl,
    themeMode,
    osTheme,
    isSyncing,
    watchAdForPoints,
    claimReferralBonus,
    unlockProWithPoints,
    toggleEarlyBirdPreview,
    setGasUrl,
    setThemeMode,
    setOsTheme,
    pushToGoogleSheet,
    copyAppsScript,
  };
}
