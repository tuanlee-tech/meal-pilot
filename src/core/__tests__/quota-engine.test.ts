import { describe, expect, it } from 'vitest';
import { ERROR_CODES, QUOTA_CONSTANTS } from '../../config/constants';
import type { WalletState } from '../../types/domain';
import {
  checkProAccess,
  rewardAdWatch,
  rewardReferral,
  redeemProUnlock,
} from '../quota-engine';

const createBaseWallet = (overrides: Partial<WalletState> = {}): WalletState => ({
  pointsBalance: 0,
  trialStartedAt: '2026-12-01T00:00:00.000Z',
  proExpiresAt: null,
  monthlyAdPoints: 0,
  adMonthKey: '2026-12',
  dailyAdCount: 0,
  lastAdDateKey: null,
  ...overrides,
});

describe('quota-engine (TC-14 .. TC-17)', () => {
  it('TC-14: Reverse Trial 7 ngày còn quyền Pro trong TRIAL_DAYS, hết hạn từ ngày thứ 8 trừ khi bật earlyBirdFreeMode', () => {
    const wallet = createBaseWallet({ trialStartedAt: '2026-12-01T00:00:00.000Z' });

    const day1 = checkProAccess(wallet, '2026-12-01T12:00:00.000Z', {
      earlyBirdFreeMode: false,
    });
    const day7 = checkProAccess(wallet, '2026-12-07T23:00:00.000Z', {
      earlyBirdFreeMode: false,
    });
    const day8 = checkProAccess(wallet, '2026-12-08T01:00:00.000Z', {
      earlyBirdFreeMode: false,
    });
    const earlyBird = checkProAccess(wallet, '2026-12-20T00:00:00.000Z', {
      earlyBirdFreeMode: true,
    });

    expect(day1.hasProAccess).toBe(true);
    expect(day1.source).toBe('reverse_trial');
    expect(day1.daysRemaining).toBe(QUOTA_CONSTANTS.TRIAL_DAYS);

    expect(day7.hasProAccess).toBe(true);
    expect(day7.source).toBe('reverse_trial');

    expect(day8.hasProAccess).toBe(false);
    expect(day8.source).toBe('expired');

    expect(earlyBird.hasProAccess).toBe(true);
    expect(earlyBird.source).toBe('early_bird');
  });

  it('TC-15: điểm danh/xem quảng cáo cộng FIRST_DAILY_AD_POINTS lượt đầu, NEXT_DAILY_AD_POINTS lượt sau và reset qua ngày mới', () => {
    let wallet = createBaseWallet();

    const first = rewardAdWatch(wallet, '2026-12-02T08:00:00.000Z');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.pointsAdded).toBe(QUOTA_CONSTANTS.FIRST_DAILY_AD_POINTS);
    wallet = first.wallet;

    const second = rewardAdWatch(wallet, '2026-12-02T12:00:00.000Z');
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.pointsAdded).toBe(QUOTA_CONSTANTS.NEXT_DAILY_AD_POINTS);
    wallet = second.wallet;

    const nextDay = rewardAdWatch(wallet, '2026-12-03T08:00:00.000Z');
    expect(nextDay.ok).toBe(true);
    if (!nextDay.ok) return;
    expect(nextDay.pointsAdded).toBe(QUOTA_CONSTANTS.FIRST_DAILY_AD_POINTS);
    expect(nextDay.wallet.pointsBalance).toBe(
      QUOTA_CONSTANTS.FIRST_DAILY_AD_POINTS * 2 + QUOTA_CONSTANTS.NEXT_DAILY_AD_POINTS,
    );
  });

  it('TC-16: khóa trần quảng cáo tháng MONTHLY_AD_CAP_POINTS nhưng mời bạn bè rewardReferral vẫn cộng REFERRAL_BONUS_POINTS', () => {
    const cappedWallet = createBaseWallet({
      pointsBalance: QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS,
      monthlyAdPoints: QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS,
      adMonthKey: '2026-12',
    });

    const adResult = rewardAdWatch(cappedWallet, '2026-12-10T09:00:00.000Z');
    expect(adResult.ok).toBe(false);
    if (adResult.ok) return;
    expect(adResult.errorCode).toBe(ERROR_CODES.MONTHLY_AD_CAP_REACHED);

    const refResult = rewardReferral(cappedWallet);
    expect(refResult.ok).toBe(true);
    if (!refResult.ok) return;
    expect(refResult.pointsAdded).toBe(QUOTA_CONSTANTS.REFERRAL_BONUS_POINTS);
    expect(refResult.wallet.pointsBalance).toBe(
      QUOTA_CONSTANTS.MONTHLY_AD_CAP_POINTS + QUOTA_CONSTANTS.REFERRAL_BONUS_POINTS,
    );
  });

  it('TC-17: redeemProUnlock kiểm tra WALLET_NOT_FOUND, INSUFFICIENT_POINTS và trừ PRO_UNLOCK_COST_POINTS để gia hạn PRO_UNLOCK_DURATION_DAYS', () => {
    const nullResult = redeemProUnlock(null, '2026-12-10T00:00:00.000Z');
    expect(nullResult).toEqual({
      ok: false,
      errorCode: ERROR_CODES.WALLET_NOT_FOUND,
    });

    const poorWallet = createBaseWallet({
      pointsBalance: QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS - 1,
    });
    const poorResult = redeemProUnlock(poorWallet, '2026-12-10T00:00:00.000Z');
    expect(poorResult.ok).toBe(false);
    if (poorResult.ok) return;
    expect(poorResult.errorCode).toBe(ERROR_CODES.INSUFFICIENT_POINTS);

    const richWallet = createBaseWallet({
      pointsBalance: QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS + 50,
    });
    const unlockResult = redeemProUnlock(richWallet, '2026-12-10T00:00:00.000Z');
    expect(unlockResult.ok).toBe(true);
    if (!unlockResult.ok) return;
    expect(unlockResult.pointsSpent).toBe(QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS);
    expect(unlockResult.wallet.pointsBalance).toBe(50);

    const accessAfterUnlock = checkProAccess(unlockResult.wallet, '2026-12-10T00:00:00.000Z', {
      earlyBirdFreeMode: false,
    });
    expect(accessAfterUnlock.hasProAccess).toBe(true);
    expect(accessAfterUnlock.source).toBe('pro_points');
    expect(accessAfterUnlock.daysRemaining).toBe(QUOTA_CONSTANTS.PRO_UNLOCK_DURATION_DAYS);
  });
});
