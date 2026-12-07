import React from 'react';
import { createPortal } from 'react-dom';

interface SheetPortalProps {
  children: React.ReactNode;
}

/**
 * Portal `<Sheet>` ra trực tiếp `.framework7-root` để `.sheet-modal` (`position: absolute; bottom: 0`)
 * luôn neo đáy khung ứng dụng thay vì nằm trong `.page-content` (bị cuộn trượt lên và bị `.fm-dock` đè).
 */
export function SheetPortal({ children }: SheetPortalProps) {
  const portalTarget =
    typeof document !== 'undefined' ? document.querySelector('.framework7-root') : null;

  if (!portalTarget) {
    return <>{children}</>;
  }

  return createPortal(children, portalTarget);
}
