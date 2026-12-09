import React from 'react';
import { m } from 'motion/react';
import { SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import { CheckPopIcon } from '../../components/ui';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { usePlans } from './usePlans';

interface PlansPageProps {
  f7router?: SubpageRouterLike;
}

export function PlansPage({ f7router }: PlansPageProps) {
  const { tiers, unlockProWithPoints } = usePlans();

  return (
    <>
      <SubpageHeader title="Các gói dịch vụ" f7router={f7router} />

      <m.div
        className="fm-page-end fm-plans-stack"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {tiers.map((tier) => (
          <m.section
            key={tier.id}
            className={`fm-plan-card ${tier.isCurrent ? 'is-current' : ''} is-${tier.id}`}
            variants={widgetItemVariants}
          >
            <div className="fm-plan-head">
              <div style={{ minWidth: 0, flex: 1 }}>
                <h2 className="fm-plan-title">{tier.title}</h2>
                <div className="fm-plan-price">{tier.subtitle}</div>
              </div>
              {tier.badgeLabel && <span className="fm-plan-badge">{tier.badgeLabel}</span>}
            </div>

            <ul className="fm-plan-features">
              {tier.features.map((feature) => (
                <li key={feature} className="fm-plan-feature-row">
                  <span className="fm-plan-feature-icon" aria-hidden="true">
                    <CheckPopIcon size={15} />
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            {tier.note && <div className="fm-plan-note">{tier.note}</div>}

            {tier.canRedeem && tier.redeemLabel && (
              <div className="fm-plan-action">
                <button
                  type="button"
                  className="fm-btn-primary"
                  onClick={unlockProWithPoints}
                >
                  {tier.redeemLabel}
                </button>
              </div>
            )}
          </m.section>
        ))}
      </m.div>
    </>
  );
}

export default PlansPage;
