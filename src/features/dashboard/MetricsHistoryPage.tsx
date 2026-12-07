import React, { useState } from 'react';
import { BlockTitle } from 'framework7-react';
import { motion } from 'motion/react';
import { SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import { PlusTinyIcon, TrashIcon } from '../../components/ui';
import { LAYOUT_PERF_CONSTANTS } from '../../config/constants';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { MetricSheetModal } from './MetricSheetModal';
import { useDashboard } from './useDashboard';
import { WeightTrendChart } from './WeightTrendChart';

interface MetricsHistoryPageProps {
  f7router?: SubpageRouterLike;
}

export function MetricsHistoryPage({ f7router }: MetricsHistoryPageProps) {
  const {
    metrics,
    profile,
    currentWeightKg,
    latestMetric,
    targetWeightKg,
    addBodyMetric,
    deleteBodyMetric,
    exportMetricsCsv,
  } = useDashboard();
  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const chartData = metrics.slice(-14);

  return (
    <>
      <SubpageHeader title="Xu hướng & Lịch sử" f7router={f7router}>
        <div className="fm-top-actions">
          <button
            type="button"
            aria-label="Ghi log chỉ số"
            className="fm-icon-btn"
            onClick={() => setLogSheetOpen(true)}
            title="Ghi log ngày mới hoặc quá khứ"
          >
            <PlusTinyIcon size={16} />
          </button>
          <button type="button" className="fm-cta-pill" onClick={exportMetricsCsv}>
            Xuất CSV
          </button>
        </div>
      </SubpageHeader>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Biểu đồ cân nặng (Mục tiêu {targetWeightKg}kg)</BlockTitle>
          <div className="fm-bento-card">
            <WeightTrendChart metrics={chartData} targetWeightKg={targetWeightKg} />
          </div>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Các lần đo gần đây</BlockTitle>
          <div className="fm-grocery-card">
            {[...metrics].reverse().map((m, rowIdx) => (
              <div
                key={m.id}
                className={
                  rowIdx >= LAYOUT_PERF_CONSTANTS.METRICS_DEFERRED_ROW_START_INDEX
                    ? 'fm-metric-row fm-deferred-metric-row'
                    : 'fm-metric-row'
                }
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span className="tabular-nums" style={{ fontSize: '15.5px', fontWeight: 700 }}>
                      {m.weightKg.toFixed(1)} kg
                    </span>
                    <span className="tabular-nums" style={{ fontSize: '12px', color: 'var(--fm-text-muted)' }}>
                      {m.date}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--fm-text-muted)', marginTop: '2px' }}>
                    {m.note || `Eo ${m.waistCm}cm, ngủ ${m.sleepHours}h`}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Xóa lần đo ${m.date}`}
                  className="fm-row-delete-btn"
                  onClick={() => deleteBodyMetric(m.id)}
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            ))}
          </div>
        </motion.div>
      </motion.div>

      <MetricSheetModal
        opened={logSheetOpen}
        onClose={() => setLogSheetOpen(false)}
        defaultWeightKg={currentWeightKg}
        defaultBodyFatPct={latestMetric?.bodyFatPct || profile.bodyFatPct}
        latestMetricDate={latestMetric?.date}
        onAddMetric={addBodyMetric}
      />
    </>
  );
}

export default MetricsHistoryPage;
