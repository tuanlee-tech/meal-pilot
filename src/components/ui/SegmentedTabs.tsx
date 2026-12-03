import React from 'react';
import { motion } from 'motion/react';

export interface SegmentedTabOption<T extends string = string> {
  id: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutGroupId: string;
  compact?: boolean;
  ariaLabel?: string;
}

/** Sliding editorial pill tabs replacing default Framework7 segmented bars. */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutGroupId,
  compact = false,
  ariaLabel,
}: SegmentedTabsProps<T>) {
  return (
    <div
      className={compact ? 'fm-seg-bar fm-seg-compact' : 'fm-seg-bar'}
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={active ? 'fm-seg-item is-active' : 'fm-seg-item'}
            onClick={() => onChange(opt.id)}
          >
            {active && (
              <motion.span
                layoutId={layoutGroupId}
                className="fm-seg-indicator"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="fm-seg-label">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
