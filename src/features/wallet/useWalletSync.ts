import { useMemo, useState } from 'react';
import { checkProAccess } from '../../core/quota-engine';
import { GOOGLE_APPS_SCRIPT_TEMPLATE } from '../../storage/app-storage';
import { useActiveAppStore, useAppStore } from '../../store/useAppStore';

export function useWalletSync({ isActive = true }: { isActive?: boolean } = {}) {
  const wallet = useActiveAppStore((s) => s.wallet, isActive);
  const earlyBirdFreeMode = useActiveAppStore((s) => s.earlyBirdFreeMode, isActive);
  const gasUrl = useActiveAppStore((s) => s.gasUrl, isActive);
  const themeMode = useActiveAppStore((s) => s.themeMode, isActive);
  const osTheme = useActiveAppStore((s) => s.osTheme, isActive);
  const customFoodsCount = useActiveAppStore((s) => s.customFoods.length, isActive);

  const watchAdForPoints = useActiveAppStore((s) => s.watchAdForPoints, isActive);
  const claimReferralBonus = useActiveAppStore((s) => s.claimReferralBonus, isActive);
  const unlockProWithPoints = useActiveAppStore((s) => s.unlockProWithPoints, isActive);
  const toggleEarlyBirdPreview = useActiveAppStore((s) => s.toggleEarlyBirdPreview, isActive);
  const setGasUrl = useActiveAppStore((s) => s.setGasUrl, isActive);
  const setThemeMode = useActiveAppStore((s) => s.setThemeMode, isActive);
  const setOsTheme = useActiveAppStore((s) => s.setOsTheme, isActive);
  const showToast = useActiveAppStore((s) => s.showToast, isActive);

  const [isSyncing, setIsSyncing] = useState(false);

  const accessStatus = useMemo(
    () =>
      checkProAccess(wallet, new Date().toISOString(), {
        earlyBirdFreeMode,
      }),
    [wallet, earlyBirdFreeMode],
  );

  const pushToGoogleSheet = async () => {
    const { gasUrl: latestGasUrl, profile, metrics } = useAppStore.getState();
    if (!latestGasUrl) {
      showToast('Vui lòng dán URL Apps Script (/exec) trước khi đồng bộ', 'info');
      return;
    }
    setIsSyncing(true);
    try {
      await fetch(latestGasUrl, {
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
    customFoodsCount,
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
