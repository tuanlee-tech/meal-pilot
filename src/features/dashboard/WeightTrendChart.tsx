import React from 'react';
import type { BodyMetricEntry } from '../../storage/app-storage';

interface WeightTrendChartProps {
  metrics: BodyMetricEntry[];
  targetWeightKg: number;
}

/** Biểu đồ cân nặng SVG tự căn lề an toàn, tránh tràn nhãn ngày như F7 AreaChart. */
export function WeightTrendChart({ metrics, targetWeightKg }: WeightTrendChartProps) {
  if (metrics.length === 0) {
    return (
      <div style={{ padding: '20px 0', textAlign: 'center', fontSize: '13px', color: 'var(--fm-text-muted)' }}>
        Chưa có dữ liệu cân nặng. Hãy ghi cân để bắt đầu theo dõi xu hướng.
      </div>
    );
  }

  if (metrics.length === 1) {
    const only = metrics[0];
    const diff = Number((only.weightKg - targetWeightKg).toFixed(1));
    return (
      <div style={{ padding: '6px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div>
            <div style={{ fontSize: '11.5px', color: 'var(--fm-text-muted)', fontWeight: 600 }}>
              Điểm khởi đầu ({only.date.slice(5)})
            </div>
            <div className="tabular-nums" style={{ fontSize: '28px', fontWeight: 700, marginTop: '4px' }}>
              {only.weightKg.toFixed(1)} kg
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '11.5px', color: 'var(--fm-text-muted)' }}>Mục tiêu</div>
            <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 700, color: 'var(--f7-theme-color)' }}>
              {targetWeightKg} kg ({diff > 0 ? `-${diff}` : `+${Math.abs(diff)}`} kg)
            </div>
          </div>
        </div>
        <div
          style={{
            marginTop: '12px',
            height: '6px',
            borderRadius: '9999px',
            background: 'var(--fm-surface-subtle)',
            overflow: 'hidden',
          }}
        >
          <div style={{ width: '14%', height: '100%', borderRadius: '9999px', background: 'var(--f7-theme-color)' }} />
        </div>
        <div style={{ marginTop: '8px', fontSize: '11.5px', color: 'var(--fm-text-muted)' }}>
          Ghi thêm lần cân thứ 2 để vẽ đường xu hướng tự động.
        </div>
      </div>
    );
  }

  const width = 320;
  const height = 164;
  const pad = { top: 18, right: 18, bottom: 26, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const weights = metrics.map((m) => m.weightKg);
  const minVal = Math.min(...weights, targetWeightKg) - 1;
  const maxVal = Math.max(...weights, targetWeightKg) + 1;
  const range = Math.max(2, maxVal - minVal);

  const getX = (idx: number) =>
    pad.left + (metrics.length === 1 ? plotW / 2 : (idx / (metrics.length - 1)) * plotW);
  const getY = (val: number) => pad.top + ((maxVal - val) / range) * plotH;

  const points = metrics.map((m, idx) => ({
    x: getX(idx),
    y: getY(m.weightKg),
    label: m.date.slice(5),
    val: m.weightKg,
  }));

  const linePath = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;
  const targetY = getY(targetWeightKg);

  return (
    <div className="fm-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Biểu đồ cân nặng"
      >
        <defs>
          <linearGradient id="fmWeightAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#12b76a" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#12b76a" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Đường mục tiêu */}
        <line
          x1={pad.left}
          y1={targetY}
          x2={width - pad.right}
          y2={targetY}
          stroke="var(--f7-theme-color)"
          strokeOpacity="0.45"
          strokeDasharray="4 4"
          strokeWidth="1.2"
        />
        <text
          x={pad.left - 6}
          y={targetY + 3}
          textAnchor="end"
          fontSize="9.5"
          fill="var(--f7-theme-color)"
          fontFamily="var(--fm-font-num)"
          fontWeight="600"
        >
          {targetWeightKg}
        </text>

        {/* Trục min/max nhẹ */}
        <text
          x={pad.left - 6}
          y={pad.top + 6}
          textAnchor="end"
          fontSize="9.5"
          fill="var(--fm-text-muted)"
          fontFamily="var(--fm-font-num)"
        >
          {Math.round(maxVal)}
        </text>

        <path d={areaPath} fill="url(#fmWeightAreaGrad)" />
        <path d={linePath} fill="none" stroke="var(--f7-theme-color)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

        {points.map((p, idx) => {
          const showLabel =
            idx === 0 || idx === points.length - 1 || points.length <= 5 || idx % Math.ceil(points.length / 4) === 0;
          return (
            <g key={p.label + idx}>
              <circle cx={p.x} cy={p.y} r="3.6" fill="var(--fm-surface)" stroke="var(--f7-theme-color)" strokeWidth="2.2" />
              {showLabel && (
                <text
                  x={p.x}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="var(--fm-text-muted)"
                  fontFamily="var(--fm-font-num)"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
