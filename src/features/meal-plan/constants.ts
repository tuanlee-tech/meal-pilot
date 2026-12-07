import type { CookingStyleFilter, MealSlotType, MealStructure } from '../../types/domain';

export type MealStructureTabId = '2' | '3' | '4';

export const MEAL_STRUCTURE_OPTIONS: ReadonlyArray<{
  id: MealStructureTabId;
  value: MealStructure;
  label: string;
  slotsSummary: string;
}> = [
  { id: '2', value: 2, label: '2 bữa', slotsSummary: 'Trưa, Tối' },
  { id: '3', value: 3, label: '3 bữa', slotsSummary: 'Sáng, Trưa, Tối' },
  { id: '4', value: 4, label: '4 bữa', slotsSummary: 'Sáng, Trưa, Xế, Tối' },
];

export const COOKING_FILTERS: ReadonlyArray<{ id: CookingStyleFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'quick_10m', label: 'Nhanh 10p' },
  { id: 'vietnamese_trad', label: 'Món Việt' },
  { id: 'convenience', label: 'Siêu thị' },
];

export const SLOT_META: Record<
  MealSlotType,
  { time: string; short: string; badgeBg: string; badgeColor: string }
> = {
  breakfast: {
    time: '07:15 - SÁNG',
    short: 'Bữa Sáng',
    badgeBg: 'rgba(245, 158, 11, 0.14)',
    badgeColor: '#f59e0b',
  },
  lunch: {
    time: '12:15 - TRƯA',
    short: 'Bữa Trưa',
    badgeBg: 'rgba(16, 185, 129, 0.14)',
    badgeColor: '#10b981',
  },
  snack: {
    time: '16:30 - XẾ',
    short: 'Bữa Xế',
    badgeBg: 'rgba(139, 92, 246, 0.14)',
    badgeColor: '#8b5cf6',
  },
  dinner: {
    time: '19:45 - TỐI',
    short: 'Bữa Tối',
    badgeBg: 'rgba(14, 165, 233, 0.14)',
    badgeColor: '#0ea5e9',
  },
};

export const MISSING_MEAL_LABEL: Record<MealSlotType, string> = {
  breakfast: 'Bữa Sáng',
  lunch: 'Bữa Trưa',
  snack: 'Bữa Xế',
  dinner: 'Bữa Tối',
};

export function compactFriendlyChip(friendlyDisplay: string): string {
  return friendlyDisplay.replace(/\s*\([^)]*\)/g, '').trim();
}
