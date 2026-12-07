import { createLazySubpage } from './components/layout/LazySubpage';

const LazyMetricsHistoryPage = createLazySubpage(
  () => import('./features/dashboard/MetricsHistoryPage'),
  {
    pageName: 'metrics-history',
    title: 'Xu hướng & Lịch sử',
  },
);

const LazyMealDetailPage = createLazySubpage(
  () => import('./features/meal-plan/MealDetailPage'),
  {
    pageName: 'meal-detail',
    title: 'Chi tiết món ăn',
  },
);

const LazyBackupRestorePage = createLazySubpage(
  () => import('./features/wallet/BackupRestorePage'),
  {
    pageName: 'backup-restore',
    title: 'Sao lưu & Khôi phục',
  },
);

const LazyCustomFoodsPage = createLazySubpage(
  () => import('./features/custom-foods/CustomFoodsPage'),
  {
    pageName: 'custom-foods',
    title: 'Kho món',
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
    path: '/backup-restore/',
    component: LazyBackupRestorePage,
  },
  {
    path: '/custom-foods/',
    component: LazyCustomFoodsPage,
  },
];
