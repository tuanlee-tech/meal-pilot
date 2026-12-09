import { useCallback, useEffect, useState } from 'react';
import {
  WELCOME_TOUR_STEPS,
  isLastWelcomeTourStep,
  nextWelcomeTourStep,
  shouldShowWelcomeTour,
  type WelcomeTourTabKey,
} from '../../core/welcome-tour';
import { useAppStore } from '../../store/useAppStore';

export function useWelcomeTour({ enabled }: { enabled: boolean }) {
  const autoShow = useAppStore((s) => shouldShowWelcomeTour(s));
  const replayOpen = useAppStore((s) => s.welcomeTourReplayOpen);
  const dismissWelcomeTour = useAppStore((s) => s.dismissWelcomeTour);

  const isOpen = enabled && (autoShow || replayOpen);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  const currentStep = WELCOME_TOUR_STEPS[stepIndex] ?? WELCOME_TOUR_STEPS[0];
  const isLastStep = isLastWelcomeTourStep(stepIndex);
  const highlightedTabKey: WelcomeTourTabKey | null = isOpen ? currentStep.tabKey : null;

  const handleDismiss = useCallback(() => {
    setStepIndex(0);
    dismissWelcomeTour();
  }, [dismissWelcomeTour]);

  const handleNext = useCallback(() => {
    if (isLastWelcomeTourStep(stepIndex)) {
      handleDismiss();
      return;
    }
    setStepIndex((prev) => nextWelcomeTourStep(prev));
  }, [stepIndex, handleDismiss]);

  return {
    isOpen,
    stepIndex,
    currentStep,
    totalSteps: WELCOME_TOUR_STEPS.length,
    highlightedTabKey,
    isLastStep,
    handleNext,
    handleDismiss,
  };
}
