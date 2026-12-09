import React, { useEffect } from 'react';
import type { WelcomeTourStep } from '../../core/welcome-tour';

const ARROW_LEFT_PCT = ['13.3%', '37.8%', '62.2%', '86.7%'] as const;

interface WelcomeTourOverlayProps {
  step: WelcomeTourStep;
  stepIndex: number;
  totalSteps: number;
  isLastStep: boolean;
  onNext: () => void;
  onDismiss: () => void;
}

export function WelcomeTourOverlay({
  step,
  stepIndex,
  totalSteps,
  isLastStep,
  onNext,
  onDismiss,
}: WelcomeTourOverlayProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const arrowLeft = ARROW_LEFT_PCT[stepIndex] ?? ARROW_LEFT_PCT[0];

  return (
    <>
      <div
        className="fm-tour-backdrop"
        data-testid="welcome-tour-backdrop"
        onClick={onDismiss}
      />
      <div
        className="fm-tour-popover"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-tour-title"
        aria-describedby="fm-tour-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fm-tour-header">
          <h2 id="fm-tour-title" className="fm-tour-title">
            {step.title}
          </h2>
          <span className="fm-tour-counter tabular-nums">
            {stepIndex + 1}/{totalSteps}
          </span>
        </div>

        <p id="fm-tour-desc" className="fm-tour-desc">
          {step.description}
        </p>

        <div className="fm-tour-footer">
          <div
            className="fm-tour-dots"
            role="status"
            aria-label={`Bước ${stepIndex + 1} trên ${totalSteps}`}
          >
            {Array.from({ length: totalSteps }, (_, i) => (
              <span
                key={i}
                className={`fm-tour-dot ${i === stepIndex ? 'is-active' : ''}`}
                aria-hidden="true"
              />
            ))}
          </div>

          <div className="fm-tour-actions">
            <button
              type="button"
              className="fm-tour-skip-btn"
              onClick={onDismiss}
            >
              Bỏ qua
            </button>
            <button
              type="button"
              className="fm-cta-pill fm-tour-next-btn"
              onClick={onNext}
            >
              {isLastStep ? 'Xong' : 'Tiếp'}
            </button>
          </div>
        </div>

        <span
          className="fm-tour-arrow"
          style={{ left: arrowLeft }}
          aria-hidden="true"
        />
      </div>
    </>
  );
}

export default WelcomeTourOverlay;
