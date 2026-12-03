import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { DiceSparkIcon } from './ModernIcons';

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
  const [rollCount, setRollCount] = useState(0);
  const [isRolling, setIsRolling] = useState(false);

  useEffect(() => {
    if (rollCount === 0) return;
    setIsRolling(true);
    const timer = window.setTimeout(() => setIsRolling(false), 480);
    return () => window.clearTimeout(timer);
  }, [rollCount]);

  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      title={title}
      className={isRolling ? 'fm-dice-pill is-rolling' : 'fm-dice-pill'}
      whileTap={{ scale: 0.92 }}
      onClick={(e) => {
        e.stopPropagation();
        setRollCount((prev) => prev + 1);
        onRoll(e);
      }}
    >
      <motion.span
        key={rollCount}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
        initial={rollCount > 0 ? { rotate: 0, scale: 1 } : false}
        animate={
          rollCount > 0
            ? {
                rotate: [0, -24, 385, 360],
                scale: [1, 1.24, 0.9, 1],
              }
            : { rotate: 0, scale: 1 }
        }
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      >
        <DiceSparkIcon size={14} />
      </motion.span>
      <span>{label}</span>
    </motion.button>
  );
}
