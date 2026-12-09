export type WelcomeTourTabKey = 'dashboard' | 'mealplan' | 'grocery' | 'wallet';

export interface WelcomeTourStep {
  index: number;
  tabKey: WelcomeTourTabKey;
  title: string;
  description: string;
}

export const WELCOME_TOUR_STEPS: readonly WelcomeTourStep[] = [
  {
    index: 0,
    tabKey: 'dashboard',
    title: 'Hôm nay',
    description: 'Theo dõi calo và macro trong ngày của bạn.',
  },
  {
    index: 1,
    tabKey: 'mealplan',
    title: 'Thực đơn',
    description: 'Xem thực đơn 7 ngày và đổi món nhanh chỉ với một chạm.',
  },
  {
    index: 2,
    tabKey: 'grocery',
    title: 'Mua sắm',
    description: 'Danh sách đi chợ tự động gom gọn từ thực đơn của bạn.',
  },
  {
    index: 3,
    tabKey: 'wallet',
    title: 'Tài khoản',
    description: 'Quản lý Hồ sơ cơ thể, Gói dịch vụ và Bản sao lưu của bạn.',
  },
];

export interface WelcomeTourStateProbe {
  onboardingCompleted?: boolean;
  welcomeTourCompleted?: boolean;
}

/**
 * Chỉ tự động hiển thị Tour làm quen khi người dùng đã hoàn tất Luồng khởi tạo ban đầu
 * và có cờ `welcomeTourCompleted === false` (người dùng cũ thiếu cờ được coi là đã xem).
 */
export function shouldShowWelcomeTour(state: WelcomeTourStateProbe): boolean {
  if (!state.onboardingCompleted) return false;
  if (state.welcomeTourCompleted === undefined) return false;
  return !state.welcomeTourCompleted;
}

/**
 * Chuyển sang bước tiếp theo của Tour làm quen trong phạm vi 0..3.
 */
export function nextWelcomeTourStep(currentIndex: number): number {
  const maxIndex = WELCOME_TOUR_STEPS.length - 1;
  return Math.min(maxIndex, Math.max(0, currentIndex + 1));
}

/**
 * Kiểm tra bước hiện tại có phải bước cuối cùng (4/4) của Tour làm quen hay không.
 */
export function isLastWelcomeTourStep(currentIndex: number): boolean {
  return currentIndex >= WELCOME_TOUR_STEPS.length - 1;
}
