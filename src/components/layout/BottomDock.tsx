import React from 'react';
import { motion } from 'motion/react';
import {
  BasketBagIcon,
  MenuPlateIcon,
  PassCardIcon,
  SparkRingIcon,
} from '../ui/ModernIcons';

export type TabKey = 'dashboard' | 'mealplan' | 'grocery' | 'wallet';

interface BottomDockProps {
  activeTab: TabKey;
  onSelect: (key: TabKey, href: string) => void;
}

const DOCK_TABS: ReadonlyArray<{
  key: TabKey;
  href: string;
  label: string;
  icon: React.ReactNode;
}> = [
  { key: 'dashboard', href: '#view-dashboard', label: 'Hôm nay', icon: <SparkRingIcon /> },
  { key: 'mealplan', href: '#view-mealplan', label: 'Thực đơn', icon: <MenuPlateIcon /> },
  { key: 'grocery', href: '#view-grocery', label: 'Mua sắm', icon: <BasketBagIcon /> },
  { key: 'wallet', href: '#view-wallet', label: 'Tài khoản', icon: <PassCardIcon /> },
];

/** Thanh điều hướng nổi 4 tab phía đáy ứng dụng với pill trượt Framer Motion. */
export const BottomDock = React.memo(function BottomDock({ activeTab, onSelect }: BottomDockProps) {
  return (
    <nav className="fm-dock" aria-label="Điều hướng chính">
      {DOCK_TABS.map((t) => {
        const isActive = activeTab === t.key;
        return (
          <a
            key={t.key}
            href="#"
            data-tab={t.href}
            className={`tab-link fm-dock-btn ${isActive ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              onSelect(t.key, t.href);
            }}
          >
            {isActive && (
              <motion.span
                layoutId="fm-dock-pill"
                className="fm-dock-active-pill"
                transition={{ type: 'spring', stiffness: 440, damping: 36 }}
              />
            )}
            <span className="fm-dock-item-inner">
              {t.icon}
              <span className="fm-dock-label">{t.label}</span>
            </span>
          </a>
        );
      })}
    </nav>
  );
});
