import React, { useEffect } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { UI_TIMING_CONSTANTS } from '../../config/constants';
import { useAppStore, type ToastMessage } from '../../store/useAppStore';

interface FloatingToastProps {
  toast: ToastMessage | null;
}

/** Toast nổi căn giữa ngay phía trên BottomDock với độ tương phản cao theo Light/Dark theme. */
export function FloatingToast({ toast }: FloatingToastProps) {
  const dotClass =
    toast?.tone === 'error'
      ? 'fm-toast-dot is-error'
      : toast?.tone === 'info'
        ? 'fm-toast-dot is-info'
        : 'fm-toast-dot';

  return (
    <div className="fm-toast-layer" aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="wait">
        {toast && (
          <m.div
            key={toast.id}
            role="status"
            className="fm-toast-pill"
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
          >
            <span className={dotClass} aria-hidden="true" />
            <span className="fm-toast-text">{toast.text}</span>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Vùng đăng ký toast độc lập để thay đổi toast không làm re-render toàn bộ App shell. */
export function FloatingToastHost({ suppressed = false }: { suppressed?: boolean } = {}) {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), UI_TIMING_CONSTANTS.TOAST_AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  return <FloatingToast toast={suppressed ? null : toast} />;
}
