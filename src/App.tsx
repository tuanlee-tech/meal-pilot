import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { App as F7App, f7, View, Views } from 'framework7-react';
import { LazyMotion, MotionConfig } from 'motion/react';

const loadMotionFeatures = () => import('./config/motion-features').then((mod) => mod.default);
import { BottomDock, type TabKey } from './components/layout/BottomDock';
import { useSwipeBackArea } from './components/layout/useSwipeBackArea';
import { FeatureErrorBoundary, FloatingToastHost } from './components/ui';
import { SWIPE_BACK_CONSTANTS } from './config/constants';
import { APP_VERSION_LABEL } from './config/version';
import { shouldShowOnboarding } from './core/onboarding';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GroceryPage } from './features/grocery/GroceryPage';
import { MealPlanPage } from './features/meal-plan/MealPlanPage';
import { useWelcomeTour } from './features/onboarding/useWelcomeTour';
import { WalletPage } from './features/wallet/WalletPage';
import { appRoutes } from './routes';
import { requestPersistentStorage } from './storage/app-storage';
import { useAppStore } from './store/useAppStore';
import type { MealSlotType } from './types/domain';

const LazyOnboardingFlow = lazy(() => import('./features/onboarding/OnboardingFlow'));
const LazyWelcomeTourOverlay = lazy(() => import('./features/onboarding/WelcomeTourOverlay'));
const LazyAuthSheetModal = lazy(() => import('./features/auth/AuthSheetModal'));
const LazyPasswordSheetModal = lazy(() => import('./features/auth/PasswordSheetModal'));
const LazyPasswordRecoveryPage = lazy(() => import('./features/auth/PasswordRecoveryPage'));

export function App({ onRequestAuth }: { onRequestAuth?: () => void } = {}) {
  const themeMode = useAppStore((s) => s.themeMode);
  const hydrated = useAppStore((s) => s.hydrated);
  const initAuthAndHydrate = useAppStore((s) => s.initAuthAndHydrate);
  const showOnboarding = useAppStore((s) => shouldShowOnboarding(s));
  const authPromptRequestedAt = useAppStore((s) => s.authPromptRequestedAt);
  const authUser = useAppStore((s) => s.authUser);
  const passwordRecoveryPending = useAppStore((s) => s.passwordRecoveryPending);
  const passwordModalRequestedAt = useAppStore((s) => s.passwordModalRequestedAt);
  const clearPasswordRecovery = useAppStore((s) => s.clearPasswordRecovery);
  const isDark = themeMode === 'dark';

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const { handleViewInit } = useSwipeBackArea(
    hydrated && !showOnboarding && !passwordRecoveryPending,
  );
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [authSheetMounted, setAuthSheetMounted] = useState(false);
  if (authSheetOpen && !authSheetMounted) setAuthSheetMounted(true);

  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [passwordSheetMounted, setPasswordSheetMounted] = useState(false);
  if (passwordSheetOpen && !passwordSheetMounted) setPasswordSheetMounted(true);

  const welcomeTour = useWelcomeTour({
    enabled:
      hydrated &&
      !showOnboarding &&
      !passwordRecoveryPending &&
      !authSheetOpen &&
      !passwordSheetOpen,
  });

  useEffect(() => {
    if (authPromptRequestedAt > 0) {
      setAuthSheetOpen(true);
    }
  }, [authPromptRequestedAt]);

  useEffect(() => {
    if (passwordRecoveryPending) {
      try {
        f7?.sheet?.close('.fm-auth-sheet');
        f7?.sheet?.close('.fm-password-sheet');
      } catch {
        // Ignore in jsdom test environment
      }
      setAuthSheetOpen(false);
      setPasswordSheetOpen(false);
    }
  }, [passwordRecoveryPending]);

  useEffect(() => {
    if (hydrated && !passwordRecoveryPending && passwordModalRequestedAt > 0) {
      try {
        f7?.sheet?.close('.fm-auth-sheet');
      } catch {
        // Ignore in jsdom test environment
      }
      setAuthSheetOpen(false);
      setPasswordSheetOpen(true);
    }
  }, [hydrated, passwordRecoveryPending, passwordModalRequestedAt]);

  useEffect(() => {
    if (authUser && authSheetOpen) {
      try {
        f7?.sheet?.close('.fm-auth-sheet');
      } catch {
        // Ignore in jsdom test environment
      }
      setAuthSheetOpen(false);
    }
  }, [authUser, authSheetOpen]);

  const handleClosePasswordSheet = useCallback(() => {
    setPasswordSheetOpen(false);
    clearPasswordRecovery();
  }, [clearPasswordRecovery]);

  const handleRequestAuth = useCallback(() => {
    if (onRequestAuth) {
      onRequestAuth();
      return;
    }
    setAuthSheetOpen(true);
  }, [onRequestAuth]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.colorScheme = isDark ? 'dark' : 'light';
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const onOnline = () => useAppStore.getState().handleNetworkStatusChange(true);
    const onOffline = () => useAppStore.getState().handleNetworkStatusChange(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (useAppStore.getState().hydrated) return;
    void requestPersistentStorage();
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void initAuthAndHydrate().then((unsub) => {
      if (active) {
        unsubscribe = unsub;
      } else {
        unsub();
      }
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [initAuthAndHydrate]);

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

  const handleJumpToMeal = useCallback(
    (dayIndex: number, slotType: MealSlotType, mealIndex?: number, foodId?: string) => {
      const store = useAppStore.getState();
      store.setActiveDayIndex(dayIndex);
      store.setPendingMealFocus({ dayIndex, slotType, mealIndex, foodId });
      switchToTab('mealplan', '#view-mealplan');
    },
    [switchToTab],
  );

  useEffect(() => {
    if (!hydrated || showOnboarding || passwordRecoveryPending) return;
    const href = `#view-${activeTab}`;
    try {
      f7?.tab?.show(href);
    } catch {
      // Fallback an toàn trong test jsdom
    }
  }, [hydrated, showOnboarding, passwordRecoveryPending, activeTab]);

  if (!hydrated) {
    return (
      <div className="fm-hydration-screen" role="status" aria-live="polite" aria-busy="true">
        <div className="fm-hydration-card">
          <span className="fm-hydration-spinner" aria-hidden="true" />
          <h1 className="fm-hydration-title">MealPilot</h1>
          <p className="fm-hydration-subtitle">Đang tải dữ liệu...</p>
        </div>
        <p className="fm-hydration-version tabular-nums" data-testid="app-version">
          {APP_VERSION_LABEL}
        </p>
      </div>
    );
  }

  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion="user">
        <F7App theme="ios" dark={isDark} name="MealPilot" routes={appRoutes}>
          {passwordRecoveryPending ? (
            <Suspense fallback={null}>
              <LazyPasswordRecoveryPage />
            </Suspense>
          ) : showOnboarding ? (
            <Suspense fallback={null}>
              <LazyOnboardingFlow onRequestAuth={handleRequestAuth} />
            </Suspense>
          ) : (
            <>
              <Views tabs className="safe-areas">
                <View
                  id="view-dashboard"
                  main
                  tab
                  tabActive={activeTab === 'dashboard'}
                  iosSwipeBack
                  iosSwipeBackActiveArea={SWIPE_BACK_CONSTANTS.MAX_ACTIVE_AREA_PX}
                  iosSwipeBackThreshold={SWIPE_BACK_CONSTANTS.THRESHOLD_PX}
                  onViewInit={handleViewInit}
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
                  tabActive={activeTab === 'mealplan'}
                  iosSwipeBack
                  iosSwipeBackActiveArea={SWIPE_BACK_CONSTANTS.MAX_ACTIVE_AREA_PX}
                  iosSwipeBackThreshold={SWIPE_BACK_CONSTANTS.THRESHOLD_PX}
                  onViewInit={handleViewInit}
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
                  tabActive={activeTab === 'grocery'}
                  iosSwipeBack
                  iosSwipeBackActiveArea={SWIPE_BACK_CONSTANTS.MAX_ACTIVE_AREA_PX}
                  iosSwipeBackThreshold={SWIPE_BACK_CONSTANTS.THRESHOLD_PX}
                  onViewInit={handleViewInit}
                  routes={appRoutes}
                  onTabShow={() => setActiveTab('grocery')}
                >
                  <FeatureErrorBoundary featureName="Mua sắm">
                    <GroceryPage
                      isActive={activeTab === 'grocery'}
                      onJumpToMeal={handleJumpToMeal}
                    />
                  </FeatureErrorBoundary>
                </View>

                <View
                  id="view-wallet"
                  tab
                  tabActive={activeTab === 'wallet'}
                  iosSwipeBack
                  iosSwipeBackActiveArea={SWIPE_BACK_CONSTANTS.MAX_ACTIVE_AREA_PX}
                  iosSwipeBackThreshold={SWIPE_BACK_CONSTANTS.THRESHOLD_PX}
                  onViewInit={handleViewInit}
                  routes={appRoutes}
                  onTabShow={() => setActiveTab('wallet')}
                >
                  <FeatureErrorBoundary featureName="Tài khoản">
                    <WalletPage
                      isActive={activeTab === 'wallet'}
                      onOpenAuth={handleRequestAuth}
                    />
                  </FeatureErrorBoundary>
                </View>
              </Views>
              <BottomDock
                activeTab={activeTab}
                onSelect={switchToTab}
                highlightedTab={welcomeTour.highlightedTabKey}
              />
              {welcomeTour.isOpen && (
                <Suspense fallback={null}>
                  <LazyWelcomeTourOverlay
                    step={welcomeTour.currentStep}
                    stepIndex={welcomeTour.stepIndex}
                    totalSteps={welcomeTour.totalSteps}
                    isLastStep={welcomeTour.isLastStep}
                    onNext={welcomeTour.handleNext}
                    onDismiss={welcomeTour.handleDismiss}
                  />
                </Suspense>
              )}
            </>
          )}

          {authSheetMounted && (
            <Suspense fallback={null}>
              <LazyAuthSheetModal
                opened={authSheetOpen}
                onClose={() => setAuthSheetOpen(false)}
              />
            </Suspense>
          )}
          {passwordSheetMounted && (
            <Suspense fallback={null}>
              <LazyPasswordSheetModal
                opened={passwordSheetOpen}
                onClose={handleClosePasswordSheet}
              />
            </Suspense>
          )}
          <FloatingToastHost suppressed={welcomeTour.isOpen} />
        </F7App>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
