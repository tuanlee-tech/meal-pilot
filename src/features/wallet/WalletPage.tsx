import React, { Suspense, lazy } from 'react';
import { BlockTitle, f7, List, ListItem } from 'framework7-react';
import {m} from 'motion/react';
import { IsolatedTabPage } from '../../components/layout/IsolatedTabPage';
import {
  BackupArchiveIcon,
  ChevronRightIcon,
  GiftShareIcon,
  InfoCircleIcon,
  LockGlyphIcon,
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
import { hasPasswordLogin } from '../../core/auth-scope';
import { APP_VERSION, APP_VERSION_LABEL } from '../../config/version';
import {
  WIDGET_TAP,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { useAppStore } from '../../store/useAppStore';
import { useWalletSync } from './useWalletSync';

const LazyAccountSyncBar = lazy(() => import('./AccountSyncBar'));

const SOURCE_LABELS = {
  early_bird: 'Early Bird',
  pro_points: 'Pro',
  reverse_trial: 'Dùng thử',
  expired: 'Cơ bản',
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
    authBusy,
    signOut,
  } = useWalletSync({ isActive });
  const requestPasswordModal = useAppStore((s) => s.requestPasswordModal);
  const openWelcomeTourReplay = useAppStore((s) => s.openWelcomeTourReplay);
  const hasPassword = hasPasswordLogin(authUser);

  const identityLabel = authUser
    ? authUser.email || authUser.displayName || 'Đã đăng nhập'
    : 'Chế độ Khách';
  const showDurationPill =
    accessStatus.source === 'pro_points' || accessStatus.source === 'reverse_trial';

  const handleOpenPlans = () => {
    try {
      f7?.views?.current?.router?.navigate('/plans/');
    } catch {
      // Fallback an toàn trong môi trường test jsdom
    }
  };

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
              {!authUser && (
                <div className="fm-account-sub">Đăng nhập để đồng bộ trên nhiều thiết bị</div>
              )}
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
        <m.button
          type="button"
          className="fm-wallet-pass fm-wallet-pass-btn"
          aria-label="Xem các gói dịch vụ"
          variants={widgetItemVariants}
          whileTap={WIDGET_TAP}
          onClick={handleOpenPlans}
        >
          <div className="fm-wallet-pass-top">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="fm-wallet-pass-status">
                {SOURCE_LABELS[accessStatus.source]}
              </div>
            </div>
            <div className="fm-wallet-pass-right">
              {showDurationPill && (
                <span
                  className="fm-pill"
                  style={{ background: 'rgba(255, 255, 255, 0.2)', color: '#ffffff' }}
                >
                  Còn {accessStatus.daysRemaining} ngày
                </span>
              )}
              <span className="fm-wallet-pass-chevron" aria-hidden="true">
                <ChevronRightIcon size={18} />
              </span>
            </div>
          </div>

          <div className="fm-wallet-points-label">Điểm tích lũy</div>
          <div className="fm-wallet-points tabular-nums">{wallet.pointsBalance}</div>

          <div className="fm-wallet-pass-foot tabular-nums">
            <span>Thưởng tháng này</span>
            <span>
              {wallet.monthlyAdPoints} / {QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS}
            </span>
          </div>
        </m.button>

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
            <label slot="after" className="toggle">
              <input
                type="checkbox"
                role="switch"
                aria-label="Chế độ Tối (Dark Mode)"
                checked={themeMode === 'dark'}
                onChange={(e) => setThemeMode(e.target.checked ? 'dark' : 'light')}
              />
              <span className="toggle-icon" />
            </label>
          </ListItem>

          {import.meta.env.DEV && (
            <ListItem title="Đặc quyền Early Bird">
              <div slot="media" className="fm-ios-icon-box" style={{ background: '#f79009' }}>
                <SparklesStarIcon size={16} />
              </div>
              <label slot="after" className="toggle">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Đặc quyền Early Bird"
                  checked={earlyBirdFreeMode}
                  onChange={() => toggleEarlyBirdPreview()}
                />
                <span className="toggle-icon" />
              </label>
            </ListItem>
          )}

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

          {authUser && (
            <ListItem
              link="#"
              title={hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu đăng nhập'}
              after={!hasPassword ? 'Thêm Email' : undefined}
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                requestPasswordModal();
              }}
            >
              <div slot="media" className="fm-ios-icon-box" style={{ background: '#6366f1' }}>
                <LockGlyphIcon size={16} />
              </div>
            </ListItem>
          )}

          <ListItem
            link="/backup-restore/"
            title="Sao lưu & Khôi phục"
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#0a84ff' }}>
              <BackupArchiveIcon size={16} />
            </div>
          </ListItem>

          <ListItem
            link="#"
            title="Xem lại hướng dẫn"
            onClick={(e: React.MouseEvent) => {
              e.preventDefault();
              openWelcomeTourReplay();
            }}
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#f59e0b' }}>
              <InfoCircleIcon size={16} />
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
