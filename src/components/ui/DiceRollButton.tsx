import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { UI_TIMING_CONSTANTS } from '../../config/constants';
import { MOTION_EASE } from '../../config/motion';
import { DiceSparkIcon } from './ModernIcons';

interface RollingDiceIconProps {
  rollCount: number;
  size?: number;
}

/** Icon xúc xắc dùng chung có guard `prefers-reduced-motion` cho các nút đổi món. */
export function RollingDiceIcon({ rollCount, size = 14 }: RollingDiceIconProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.span
      key={rollCount}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
      initial={rollCount > 0 && !shouldReduceMotion ? { rotate: 0, scale: 1 } : false}
      animate={
        rollCount > 0 && !shouldReduceMotion
          ? {
              rotate: [0, -24, 385, 360],
              scale: [1, 1.24, 0.9, 1],
            }
          : { rotate: 0, scale: 1 }
      }
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.48, ease: MOTION_EASE }}
    >
      <DiceSparkIcon size={size} />
    </motion.span>
  );
}

interface DiceRollButtonProps {
  ariaLabel: string;
  label?: string;
  title?: string;
  onRoll: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/** Nút đổi món có icon xúc xắc lắc/xoay tròn kèm nhãn chữ rõ nghĩa. */
export function DiceRollButton({
  ariaLabel,
  label = 'Đổi món',
  title = 'Đổi món khác',
  onRoll,
}: DiceRollButtonProps) {
  const shouldReduceMotion = useReducedMotion();
  const [rollCount, setRollCount] = useState(0);
  const [isRolling, setIsRolling] = useState(false);

  useEffect(() => {
    if (rollCount === 0) return;
    setIsRolling(true);
    const timer = window.setTimeout(() => setIsRolling(false), UI_TIMING_CONSTANTS.DICE_ROLL_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [rollCount]);

  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      title={title}
      className={isRolling ? 'fm-dice-pill is-rolling' : 'fm-dice-pill'}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
      onClick={(e) => {
        e.stopPropagation();
        setRollCount((prev) => prev + 1);
        onRoll(e);
      }}
    >
      <RollingDiceIcon rollCount={rollCount} size={14} />
      <span>{label}</span>
    </motion.button>
  );
}
