import { useMemo } from 'react';
import { QUOTA_CONSTANTS } from '../../config/constants';
import { checkProAccess } from '../../core/quota-engine';
import { useAppStore } from '../../store/useAppStore';

export type PlanTierId = 'free' | 'early_bird' | 'pro';

export interface PlanTierCardModel {
  id: PlanTierId;
  title: string;
  subtitle: string;
  features: readonly string[];
  isCurrent: boolean;
  badgeLabel: string | null;
  note: string | null;
  canRedeem: boolean;
  redeemLabel: string | null;
}

export function usePlans() {
  const wallet = useAppStore((s) => s.wallet);
  const earlyBirdFreeMode = useAppStore((s) => s.earlyBirdFreeMode);
  const unlockProWithPoints = useAppStore((s) => s.unlockProWithPoints);

  const accessStatus = useMemo(
    () =>
      checkProAccess(wallet, new Date().toISOString(), {
        earlyBirdFreeMode,
      }),
    [wallet, earlyBirdFreeMode],
  );

  const tiers = useMemo<PlanTierCardModel[]>(() => {
    const source = accessStatus.source;
    const isEarlyBird = source === 'early_bird';
    const isProPoints = source === 'pro_points';
    const isTrial = source === 'reverse_trial';
    const isFree = source === 'expired';

    let proBadgeLabel: string | null = null;
    if (isProPoints) {
      proBadgeLabel = `Đang dùng (còn ${accessStatus.daysRemaining} ngày)`;
    } else if (isTrial) {
      proBadgeLabel = `Đang dùng thử (còn ${accessStatus.daysRemaining} ngày)`;
    }

    let proRedeemLabel: string | null = null;
    if (!isEarlyBird) {
      proRedeemLabel = isProPoints
        ? `Gia hạn (${QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS} điểm)`
        : `Đổi ${QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS} điểm`;
    }

    return [
      {
        id: 'free',
        title: 'Cơ bản',
        subtitle: 'Miễn phí',
        features: [
          'Thiết lập hồ sơ cơ thể và định mức dinh dưỡng',
          'Tạo và chỉnh sửa thực đơn 7 ngày linh hoạt',
          'Quản lý kho món ăn và kho nguyên liệu riêng',
          'Tự động gom danh sách đi chợ theo ngày hoặc tuần',
        ],
        isCurrent: isFree,
        badgeLabel: isFree ? 'Đang dùng' : null,
        note: null,
        canRedeem: false,
        redeemLabel: null,
      },
      {
        id: 'early_bird',
        title: 'Early Bird',
        subtitle: 'Ưu đãi người dùng sớm',
        features: [
          'Toàn bộ tính năng của gói Cơ bản',
          'Tự động tạo và đổi mới thực đơn 7 ngày',
          'Đổi món nhanh chỉ với 1 chạm',
        ],
        isCurrent: isEarlyBird,
        badgeLabel: isEarlyBird ? 'Đang dùng' : null,
        note: null,
        canRedeem: false,
        redeemLabel: null,
      },
      {
        id: 'pro',
        title: 'Pro',
        subtitle: `${QUOTA_CONSTANTS.PRO_UNLOCK_COST_POINTS} điểm / ${QUOTA_CONSTANTS.PRO_UNLOCK_DURATION_DAYS} ngày`,
        features: [
          'Toàn bộ tính năng của gói Cơ bản',
          'Tự động tạo và đổi mới thực đơn 7 ngày',
          'Đổi món nhanh chỉ với 1 chạm',
          'Gia hạn linh hoạt bằng điểm tích lũy',
        ],
        isCurrent: isProPoints || isTrial,
        badgeLabel: proBadgeLabel,
        note: isEarlyBird ? 'Đã bao gồm trong Early Bird' : null,
        canRedeem: !isEarlyBird,
        redeemLabel: proRedeemLabel,
      },
    ];
  }, [accessStatus]);

  return {
    tiers,
    pointsBalance: wallet.pointsBalance,
    unlockProWithPoints,
  };
}
