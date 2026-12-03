import { ERROR_CODES, QUOTA_CONSTANTS } from '../config/constants';
import type { ProAccessStatus, WalletMutationResult, WalletState } from '../types/domain';

const MS_PER_DAY = 86_400_000;

/**
 * Kiểm tra quyền sử dụng tính năng Tự động hóa (Early Bird / Pro Points / Reverse Trial 7 ngày).
 */
export function checkProAccess(
  wallet: WalletState | null,
  nowIso: string,
  options?: { earlyBirdFreeMode?: boolean },
): ProAccessStatus {
  if (options?.earlyBirdFreeMode) {
    return {
      hasProAccess: true,
      source: 'early_bird',
      daysRemaining: QUOTA_CONSTANTS.PRO_UNLOCK_DURATION_DAYS,
    };
  }

  if (!wallet) {
    return {
      hasProAccess: false,
      source: 'expired',
      daysRemaining: 0,
      errorCode: ERROR_CODES.WALLET_NOT_FOUND,
    };
  }

  const nowMs = Date.parse(nowIso);

  if (wallet.proExpiresAt) {
    const proEndMs = Date.parse(wallet.proExpiresAt);
    if (proEndMs > nowMs) {
      return {
        hasProAccess: true,
        source: 'pro_points',
        daysRemaining: Math.max(1, Math.ceil((proEndMs - nowMs) / MS_PER_DAY)),
      };
    }
  }

  const trialEndMs = Date.parse(wallet.trialStartedAt) + QUOTA_CONSTANTS.TRIAL_DAYS * MS_PER_DAY;
  if (trialEndMs > nowMs) {
    return {
      hasProAccess: true,
      source: 'reverse_trial',
      daysRemaining: Math.min(
        QUOTA_CONSTANTS.TRIAL_DAYS,
        Math.max(1, Math.ceil((trialEndMs - nowMs) / MS_PER_DAY)),
      ),
    };
  }

  return {
    hasProAccess: false,
    source: 'expired',
    daysRemaining: 0,
  };
}

/**
 * Điểm danh / Xem quảng cáo tích điểm mỗi ngày (+10đ lượt đầu, +3đ lượt sau, trần 300đ/tháng).
 */
export function rewardAdWatch(wallet: WalletState | null, nowIso: string): WalletMutationResult {
  if (!wallet) {
    return {
      ok: false,
      errorCode: ERROR_CODES.WALLET_NOT_FOUND,
    };
  }

  const monthKey = nowIso.slice(0, 7);
  const dateKey = nowIso.slice(0, 10);

  const monthlyAdPoints = wallet.adMonthKey === monthKey ? wallet.monthlyAdPoints : 0;
  const dailyAdCount = wallet.lastAdDateKey === dateKey ? wallet.dailyAdCount : 0;

  if (monthlyAdPoints >= QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS) {
    return {
      ok: false,
      errorCode: ERROR_CODES.MONTHLY_AD_CAP_REACHED,
      wallet: {
        ...wallet,
        monthlyAdPoints,
        adMonthKey: monthKey,
        dailyAdCount,
      },
    };
  }

  const baseReward =
    dailyAdCount === 0
      ? QUOTA_CONSTANTS.FIRST_DAILY_AD_POINTS
      : QUOTA_CONSTANTS.NEXT_DAILY_AD_POINTS;
  const pointsAdded = Math.min(
    baseReward,
    QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS - monthlyAdPoints,
  );

  return {
    ok: true,
    pointsAdded,
    wallet: {
      ...wallet,
      pointsBalance: wallet.pointsBalance + pointsAdded,
      monthlyAdPoints: monthlyAdPoints + pointsAdded,
      adMonthKey: monthKey,
      dailyAdCount: dailyAdCount + 1,
      lastAdDateKey: dateKey,
    },
  };
}

/**
 * Cộng điểm mời bạn bè (+30đ/lượt, không bị chặn bởi trần quảng cáo tháng).
 */
export function rewardReferral(wallet: WalletState | null): WalletMutationResult {
  if (!wallet) {
    return {
      ok: false,
      errorCode: ERROR_CODES.WALLET_NOT_FOUND,
    };
  }

  return {
    ok: true,
    pointsAdded: QUOTA_CONSTANTS.REFERRAL_BONUS_POINTS,
    wallet: {
      ...wallet,
      pointsBalance: wallet.pointsBalance + QUOTA_CONSTANTS.REFERRAL_BONUS_POINTS,
    },
  };
}

/**
 * Đổi 300 điểm mở khóa gói Tự động hóa trong 30 ngày.
 */
export function redeemProUnlock(wallet: WalletState | null, nowIso: string): WalletMutationResult {
  if (!wallet) {
    return {
      ok: false,
      errorCode: ERROR_CODES.WALLET_NOT_FOUND,
    };
  }

  if (wallet.pointsBalance < QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS) {
    return {
      ok: false,
      errorCode: ERROR_CODES.INSUFFICIENT_POINTS,
      wallet,
    };
  }

  const nowMs = Date.parse(nowIso);
  const baseMs = wallet.proExpiresAt ? Math.max(nowMs, Date.parse(wallet.proExpiresAt)) : nowMs;
  const nextExpiresAt = new Date(
    baseMs + QUOTA_CONSTANTS.PRO_UNLOCK_DURATION_DAYS * MS_PER_DAY,
  ).toISOString();

  return {
    ok: true,
    pointsSpent: QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS,
    wallet: {
      ...wallet,
      pointsBalance: wallet.pointsBalance - QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS,
      proExpiresAt: nextExpiresAt,
    },
  };
}
