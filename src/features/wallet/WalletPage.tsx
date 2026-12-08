import React, { Suspense, lazy } from 'react';
import { BlockTitle, List, ListItem, Toggle } from 'framework7-react';
import {m} from 'motion/react';
import { IsolatedTabPage } from '../../components/layout/IsolatedTabPage';
import {
  BackupArchiveIcon,
  GiftShareIcon,
  MenuPlateIcon,
  MoonMinimalIcon,
  PassCardIcon,
  PlayMediaIcon,
  RefreshIcon,
  SparklesStarIcon,
  TuneSlidersIcon,
} from '../../components/ui';
import { checkForPwaUpdateNow } from '../../adapters/pwa-updater';
import { QUOTA_CONSTANTS } from '../../config/constants';
import { APP_VERSION, APP_VERSION_LABEL } from '../../config/version';
import {
  PROGRESS_SPRING_TRANSITION,
  WIDGET_TAP,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { clampUnitRatio } from '../../core/calculator';
import { useAppStore } from '../../store/useAppStore';
import { useWalletSync } from './useWalletSync';

const LazyAccountSyncBar = lazy(() => import('./AccountSyncBar'));

const SOURCE_LABELS = {
  early_bird: 'Early Bird — Mở khóa toàn bộ',
  pro_points: 'MealPilot Pro — Đang kích hoạt',
  reverse_trial: `Dùng thử ${QUOTA_CONSTANTS.TRIAL_DAYS} ngày miễn phí`,
  expired: 'Hết dùng thử — Tích điểm gia hạn',
} as const;

export function WalletPage({
  isActive = true,
  onOpenAuth,
}: {
  isActive?: boolean;
  onOpenAuth?: () => void;
}) {
  return (
    <IsolatedTabPage pageName="wallet" isActive={isActive}>
      {(active) => <WalletTabContent isActive={active} onOpenAuth={onOpenAuth} />}
    </IsolatedTabPage>
  );
}

function WalletTabContent({
  isActive,
  onOpenAuth,
}: {
  isActive: boolean;
  onOpenAuth?: () => void;
}) {
  const {
    wallet,
    accessStatus,
    earlyBirdFreeMode,
    themeMode,
    catalogFoodsCount,
    targetCalories,
    watchAdForPoints,
    claimReferralBonus,
    unlockProWithPoints,
    toggleEarlyBirdPreview,
    setThemeMode,
    authUser,
    authConfigured,
    authBusy,
    signOut,
  } = useWalletSync({ isActive });

  const pointsRatio = clampUnitRatio(
    wallet.pointsBalance,
    QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS,
  );
  const identityLabel = authUser
    ? authUser.email || authUser.displayName || 'Đã đăng nhập'
    : 'Chế độ Khách';

  return (
    <>
      <header className="fm-topbar">
        <div>
          <div className="fm-eyebrow">
            <span className="fm-eyebrow-dot" />
            <span>Tiện ích & Đồng bộ</span>
          </div>
          <h1 className="fm-page-heading">Tài khoản</h1>
        </div>
      </header>

      <m.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Tài khoản người dùng */}
        <m.div className="fm-account-card" variants={widgetItemVariants}>
          <div className="fm-account-header">
            <div className="fm-account-avatar" aria-hidden="true">
              <PassCardIcon size={20} />
            </div>
            <div className="fm-account-meta">
              <div className="fm-account-kicker">Tài khoản người dùng</div>
              <div className="fm-account-identity" title={identityLabel}>
                {identityLabel}
              </div>
              <div className="fm-account-sub">
                {authUser
                  ? `Dữ liệu tách biệt theo tài khoản (${authUser.provider === 'google' ? 'Google' : 'Email'})`
                  : authConfigured
                    ? 'Đăng nhập Google hoặc Email để tách hồ sơ theo tài khoản'
                    : 'Đang lưu cục bộ trên thiết bị này'}
              </div>
            </div>
            {authUser ? (
              <button
                type="button"
                className="fm-btn-soft fm-account-action-btn"
                disabled={authBusy}
                onClick={() => void signOut()}
              >
                Đăng xuất
              </button>
            ) : (
              <button
                type="button"
                className="fm-cta-pill fm-account-action-btn"
                disabled={authBusy}
                onClick={onOpenAuth}
              >
                Đăng nhập
              </button>
            )}
          </div>

          {authUser && (
            <Suspense fallback={null}>
              <LazyAccountSyncBar isActive={isActive} />
            </Suspense>
          )}
        </m.div>

        {/* MealPilot Metallic Emerald Pass */}
        <m.div className="fm-wallet-pass" variants={widgetItemVariants}>
          <div className="fm-wallet-pass-top">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="fm-wallet-pass-kicker">
                Gói Tự Động Hóa MealPilot
              </div>
              <div className="fm-wallet-pass-status">
                {SOURCE_LABELS[accessStatus.source]}
              </div>
            </div>
            <span
              className="fm-pill"
              style={{ background: 'rgba(255, 255, 255, 0.2)', color: '#ffffff' }}
            >
              {accessStatus.hasProAccess ? `Còn ${accessStatus.daysRemaining} ngày` : 'Cần gia hạn'}
            </span>
          </div>

          <div className="fm-wallet-points">
            {wallet.pointsBalance}{' '}
            <span className="fm-wallet-points-unit">
              / {QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS} điểm
            </span>
          </div>

          <div className="fm-wallet-progress-track">
            <m.div
              className="fm-wallet-progress-fill"
              style={{ transform: `scaleX(${pointsRatio})` }}
              initial={false}
              animate={{ scaleX: pointsRatio }}
              transition={PROGRESS_SPRING_TRANSITION}
            />
          </div>

          <div className="fm-wallet-pass-foot tabular-nums">
            <span>Thưởng tháng này</span>
            <span>
              {wallet.monthlyAdPoints} / {QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS} điểm
            </span>
          </div>
        </m.div>

        {/* Bento Rewards 2 cột */}
        <div className="fm-bento-pair">
          <m.button
            type="button"
            className="fm-bento-mini"
            style={{ border: '1px solid var(--fm-border)' }}
            variants={widgetItemVariants}
            whileTap={WIDGET_TAP}
            onClick={watchAdForPoints}
          >
            <div
              className="fm-bento-mini-icon"
              style={{ background: 'rgba(10, 132, 255, 0.14)', color: '#0a84ff' }}
            >
              <PlayMediaIcon size={18} />
            </div>
            <div className="fm-bento-big-num" style={{ color: '#0a84ff' }}>
              +
              {wallet.dailyAdCount === 0
                ? QUOTA_CONSTANTS.FIRST_DAILY_AD_POINTS
                : QUOTA_CONSTANTS.NEXT_DAILY_AD_POINTS}{' '}
              điểm
            </div>
            <div className="fm-bento-sub">Điểm danh hôm nay</div>
          </m.button>

          <m.button
            type="button"
            className="fm-bento-mini"
            style={{ border: '1px solid var(--fm-border)' }}
            variants={widgetItemVariants}
            whileTap={WIDGET_TAP}
            onClick={claimReferralBonus}
          >
            <div
              className="fm-bento-mini-icon"
              style={{ background: 'rgba(191, 90, 242, 0.14)', color: '#bf5af2' }}
            >
              <GiftShareIcon size={18} />
            </div>
            <div className="fm-bento-big-num" style={{ color: '#bf5af2' }}>
              +{QUOTA_CONSTANTS.REFERRAL_BONUS_POINTS} điểm
            </div>
            <div className="fm-bento-sub">Mời bạn bè</div>
          </m.button>
        </div>

        <m.div className="fm-redeem-card" variants={widgetItemVariants}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="fm-redeem-title">
              Mở {QUOTA_CONSTANTS.PRO_UNLOCK_DURATION_DAYS} ngày Tự động hóa
            </div>
            <div className="fm-redeem-sub tabular-nums">
              Hiện có {wallet.pointsBalance} điểm tích lũy
            </div>
          </div>
          <m.button
            type="button"
            className="fm-cta-pill"
            whileTap={{ scale: 0.94 }}
            onClick={unlockProWithPoints}
          >
            Đổi {QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS} điểm
          </m.button>
        </m.div>

        <m.div variants={widgetItemVariants}>
          <BlockTitle>Cài đặt & Đồng bộ</BlockTitle>
          <List strongIos outlineIos insetIos dividersIos>
          <ListItem title="Chế độ Tối (Dark Mode)">
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#3a3a3c' }}>
              <MoonMinimalIcon size={16} />
            </div>
            <Toggle
              slot="after"
              checked={themeMode === 'dark'}
              onToggleChange={(checked: boolean) => setThemeMode(checked ? 'dark' : 'light')}
            />
          </ListItem>

          <ListItem title="Đặc quyền Early Bird">
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#f79009' }}>
              <SparklesStarIcon size={16} />
            </div>
            <Toggle
              slot="after"
              checked={earlyBirdFreeMode}
              onToggleChange={() => toggleEarlyBirdPreview()}
            />
          </ListItem>

          <ListItem
            link="/body-profile/"
            title="Hồ sơ cơ thể"
            after={`${targetCalories.toLocaleString('vi-VN')} kcal`}
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#0ea5e9' }}>
              <TuneSlidersIcon size={16} />
            </div>
          </ListItem>

          <ListItem
            link="/custom-foods/"
            title="Kho món"
            after={`${catalogFoodsCount} món`}
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#10b981' }}>
              <MenuPlateIcon size={16} />
            </div>
          </ListItem>

          <ListItem
            link="/backup-restore/"
            title="Sao lưu & Khôi phục"
            after="JSON"
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#0a84ff' }}>
              <BackupArchiveIcon size={16} />
            </div>
          </ListItem>

          <ListItem
            link="#"
            title="Kiểm tra cập nhật"
            after={`v${APP_VERSION}`}
            onClick={(e: React.MouseEvent) => {
              e.preventDefault();
              void checkForPwaUpdateNow().then((result) => {
                const showToast = useAppStore.getState().showToast;
                if (result === 'updating') {
                  showToast('Đang tải bản cập nhật mới...', 'info');
                } else if (result === 'offline') {
                  showToast('Cần kết nối mạng để kiểm tra cập nhật', 'error');
                } else if (result === 'unsupported') {
                  showToast('Trình duyệt không hỗ trợ cập nhật tự động', 'info');
                } else {
                  showToast(`Bạn đang dùng bản mới nhất (${APP_VERSION_LABEL})`, 'success');
                }
              });
            }}
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#14b8a6' }}>
              <RefreshIcon size={16} />
            </div>
          </ListItem>
        </List>
        </m.div>

        <div className="fm-wallet-version-footer tabular-nums" data-testid="wallet-app-version">
          MealPilot {APP_VERSION_LABEL}
        </div>
      </m.div>
    </>
  );
}
