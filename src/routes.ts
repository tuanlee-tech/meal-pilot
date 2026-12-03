import { MetricsHistoryPage } from './features/dashboard/MetricsHistoryPage';
import { MealDetailPage } from './features/meal-plan/MealDetailPage';
import { SheetSyncPage } from './features/wallet/SheetSyncPage';

export const appRoutes = [
  {
    path: '/metrics-history/',
    component: MetricsHistoryPage,
  },
  {
    path: '/meal-detail/:dayIndex/:mealIndex/',
    component: MealDetailPage,
  },
  {
    path: '/sheet-sync/',
    component: SheetSyncPage,
  },
];
