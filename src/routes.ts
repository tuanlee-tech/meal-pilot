import { createLazySubpage } from './components/layout/LazySubpage';

const LazyMetricsHistoryPage = createLazySubpage(
  () => import('./features/dashboard/MetricsHistoryPage'),
  {
    pageName: 'metrics-history',
    title: 'Xu hướng & Lịch sử',
    featureName: 'Xu hướng & Lịch sử',
  },
);

const LazyMealDetailPage = createLazySubpage(
  () => import('./features/meal-plan/MealDetailPage'),
  {
    pageName: 'meal-detail',
    title: 'Chi tiết món ăn',
    featureName: 'Chi tiết món ăn',
  },
);

const LazySheetSyncPage = createLazySubpage(
  () => import('./features/wallet/SheetSyncPage'),
  {
    pageName: 'sheet-sync',
    title: 'Google Sheet DB',
    featureName: 'Google Sheet DB',
  },
);

export const appRoutes = [
  {
    path: '/metrics-history/',
    component: LazyMetricsHistoryPage,
  },
  {
    path: '/meal-detail/:dayIndex/:mealIndex/',
    component: LazyMealDetailPage,
  },
  {
    path: '/sheet-sync/',
    component: LazySheetSyncPage,
  },
];
