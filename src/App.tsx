import React, { useEffect, useState } from 'react';
import { App as F7App, f7, View, Views } from 'framework7-react';
import { MotionConfig } from 'motion/react';
import { BottomDock, type TabKey } from './components/layout/BottomDock';
import { FeatureErrorBoundary, FloatingToast } from './components/ui';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GroceryPage } from './features/grocery/GroceryPage';
import { MealPlanPage } from './features/meal-plan/MealPlanPage';
import { WalletPage } from './features/wallet/WalletPage';
import { appRoutes } from './routes';
import { useAppStore } from './store/useAppStore';

export function App() {
  const themeMode = useAppStore((s) => s.themeMode);
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);
  const isDark = themeMode === 'dark';

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 2500);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  const switchToTab = (key: TabKey, href: string) => {
    setActiveTab(key);
    try {
      f7?.tab?.show(href);
    } catch {
      // Fallback an toàn trong test jsdom
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <F7App theme="ios" dark={isDark} name="MealPilot" routes={appRoutes}>
        <Views tabs className="safe-areas">
          <View
            id="view-dashboard"
            main
            tab
            tabActive
            iosSwipeBack
            routes={appRoutes}
            onTabShow={() => setActiveTab('dashboard')}
          >
            <FeatureErrorBoundary featureName="Hôm nay">
              <DashboardPage
                isActive={activeTab === 'dashboard'}
                onGoToMealPlan={() => switchToTab('mealplan', '#view-mealplan')}
              />
            </FeatureErrorBoundary>
          </View>

          <View
            id="view-mealplan"
            tab
            iosSwipeBack
            routes={appRoutes}
            onTabShow={() => setActiveTab('mealplan')}
          >
            <FeatureErrorBoundary featureName="Thực đơn 7 ngày">
              <MealPlanPage isActive={activeTab === 'mealplan'} />
            </FeatureErrorBoundary>
          </View>

          <View
            id="view-grocery"
            tab
            iosSwipeBack
            routes={appRoutes}
            onTabShow={() => setActiveTab('grocery')}
          >
            <FeatureErrorBoundary featureName="Mua sắm">
              <GroceryPage isActive={activeTab === 'grocery'} />
            </FeatureErrorBoundary>
          </View>

          <View
            id="view-wallet"
            tab
            iosSwipeBack
            routes={appRoutes}
            onTabShow={() => setActiveTab('wallet')}
          >
            <FeatureErrorBoundary featureName="Tài khoản">
              <WalletPage isActive={activeTab === 'wallet'} />
            </FeatureErrorBoundary>
          </View>
        </Views>

        <FloatingToast toast={toast} />
        <BottomDock activeTab={activeTab} onSelect={switchToTab} />
      </F7App>
    </MotionConfig>
  );
}

export default App;
