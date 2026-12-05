import React, { useCallback, useEffect, useState } from 'react';
import { App as F7App, f7, View, Views } from 'framework7-react';
import { MotionConfig } from 'motion/react';
import { BottomDock, type TabKey } from './components/layout/BottomDock';
import { FeatureErrorBoundary, FloatingToastHost } from './components/ui';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GroceryPage } from './features/grocery/GroceryPage';
import { MealPlanPage } from './features/meal-plan/MealPlanPage';
import { WalletPage } from './features/wallet/WalletPage';
import { appRoutes } from './routes';
import { useAppStore } from './store/useAppStore';

export function App() {
  const themeMode = useAppStore((s) => s.themeMode);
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

  const switchToTab = useCallback((key: TabKey, href: string) => {
    setActiveTab(key);
    try {
      f7?.tab?.show(href);
    } catch {
      // Fallback an toàn trong test jsdom
    }
  }, []);

  const handleGoToMealPlan = useCallback(() => {
    switchToTab('mealplan', '#view-mealplan');
  }, [switchToTab]);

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
                onGoToMealPlan={handleGoToMealPlan}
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

        <FloatingToastHost />
        <BottomDock activeTab={activeTab} onSelect={switchToTab} />
      </F7App>
    </MotionConfig>
  );
}

export default App;
