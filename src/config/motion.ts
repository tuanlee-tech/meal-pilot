import type { Variants } from 'motion/react';

/** Đường cong gia tốc mượt kiểu iOS / Linear (không bật nảy gây rối mắt). */
export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const WIDGET_TAP = { scale: 0.975 } as const;

export const widgetContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.042,
      delayChildren: 0.02,
    },
  },
};

export const widgetItemVariants: Variants = {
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
