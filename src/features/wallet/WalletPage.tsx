import React from 'react';
import { BlockTitle, List, ListItem, Page, Toggle } from 'framework7-react';
import { motion } from 'motion/react';
import {
  CloudSyncIcon,
  GiftShareIcon,
  MoonMinimalIcon,
  PlayMediaIcon,
  SparklesStarIcon,
} from '../../components/ui';
import { QUOTA_CONSTANTS } from '../../config/constants';
import {
  WIDGET_TAP,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { useWalletSync } from './useWalletSync';

const SOURCE_LABELS = {
  early_bird: 'Early Bird — Mở khóa toàn bộ',
  pro_points: 'MealPilot Pro — Đang kích hoạt',
  reverse_trial: `Dùng thử ${QUOTA_CONSTANTS.TRIAL_DAYS} ngày miễn phí`,
  expired: 'Hết dùng thử — Tích điểm gia hạn',
} as const;

export function WalletPage({ isActive = true }: { isActive?: boolean }) {
  const {
    wallet,
    accessStatus,
    earlyBirdFreeMode,
    gasUrl,
    themeMode,
    watchAdForPoints,
    claimReferralBonus,
    unlockProWithPoints,
    toggleEarlyBirdPreview,
    setThemeMode,
  } = useWalletSync();

  const pointsPct = Math.min(
    100,
    Math.round((wallet.pointsBalance / QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS) * 100),
  );

  return (
    <Page name="wallet" noNavbar>
      <header className="fm-topbar">
        <div>
          <div className="fm-eyebrow">
            <span className="fm-eyebrow-dot" />
            <span>Tiện ích & Đồng bộ</span>
          </div>
          <h1 className="fm-page-heading">Tài khoản</h1>
        </div>
      </header>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate={isActive ? 'visible' : 'hidden'}
      >
        {/* MealPilot Metallic Emerald Pass */}
        <motion.div className="fm-wallet-pass" variants={widgetItemVariants}>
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

          <div
            style={{
              height: '6px',
              borderRadius: '9999px',
              background: 'rgba(255,255,255,0.2)',
              marginTop: '12px',
              overflow: 'hidden',
            }}
          >
            <motion.div
              style={{ height: '100%', background: '#ffffff', borderRadius: '9999px' }}
              initial={{ width: 0 }}
              animate={{ width: `${pointsPct}%` }}
              transition={{ type: 'spring', stiffness: 180, damping: 24 }}
            />
          </div>

          <div className="fm-wallet-pass-foot tabular-nums">
            <span>Thưởng tháng này</span>
            <span>
              {wallet.monthlyAdPoints} / {QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS} điểm
            </span>
          </div>
        </motion.div>

        {/* Bento Rewards 2 cột */}
        <div className="fm-bento-pair">
          <motion.button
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
          </motion.button>

          <motion.button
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
          </motion.button>
        </div>

        <motion.div className="fm-redeem-card" variants={widgetItemVariants}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="fm-redeem-title">
              Mở {QUOTA_CONSTANTS.PRO_UNLOCK_DURATION_DAYS} ngày Tự động hóa
            </div>
            <div className="fm-redeem-sub tabular-nums">
              Hiện có {wallet.pointsBalance} điểm tích lũy
            </div>
          </div>
          <motion.button
            type="button"
            className="fm-cta-pill"
            whileTap={{ scale: 0.94 }}
            onClick={unlockProWithPoints}
          >
            Đổi {QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS} điểm
          </motion.button>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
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
            link="/sheet-sync/"
            title="Google Sheet DB"
            after={gasUrl ? 'Đã kết nối' : 'Chưa gắn URL'}
          >
            <div slot="media" className="fm-ios-icon-box" style={{ background: '#12b76a' }}>
              <CloudSyncIcon size={16} />
            </div>
          </ListItem>
        </List>
        </motion.div>
      </motion.div>
    </Page>
  );
}
