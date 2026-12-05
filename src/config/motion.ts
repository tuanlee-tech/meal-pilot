/** Đường cong gia tốc mượt kiểu iOS / Linear (không bật nảy gây rối mắt). */
export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const WIDGET_TAP = { scale: 0.975 } as const;

export const PROGRESS_SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 170,
  damping: 24,
};

export const drawerRevealVariants = {
  hidden: { opacity: 0, y: -6, scaleY: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scaleY: 1,
    transition: { duration: 0.18, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    y: -4,
    scaleY: 0.96,
    transition: { duration: 0.14, ease: MOTION_EASE },
  },
};

export const widgetContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.042,
      delayChildren: 0.02,
    },
  },
};

export const widgetItemVariants = {
  hidden: {
    opacity: 0,
    y: 10,
    scale: 0.985,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.34,
      ease: MOTION_EASE,
    },
  },
};
