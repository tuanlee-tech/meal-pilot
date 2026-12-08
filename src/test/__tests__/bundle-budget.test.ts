import { describe, expect, it } from 'vitest';
import { analyzeDistBundle, BUNDLE_BUDGET_CONSTANTS } from '../../../scripts/check-bundle-budget.mjs';

const VALID_INDEX_HTML = `<!doctype html>
<html>
  <head>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/vendor-react-123.js">
    <link rel="modulepreload" crossorigin href="/assets/vendor-f7-456.js">
  </head>
</html>`;

const VALID_ASSETS = [
  { name: 'index-abc.js', size: 220_000 },
  { name: 'vendor-react-123.js', size: 190_000 },
  { name: 'vendor-f7-456.js', size: 110_000 },
  { name: 'MetricsHistoryPage-111.js', size: 8_000 },
  { name: 'MealDetailPage-222.js', size: 7_500 },
  { name: 'BackupRestorePage-444.js', size: 6_000 },
  { name: 'CustomFoodsPage-555.js', size: 6_500 },
  { name: 'BodyProfilePage-666.js', size: 7_000 },
];

describe('analyzeDistBundle', () => {
  it('xac nhan hop le khi entry, startup, lazy chunks va font dat chuan ngan sach', () => {
    const report = analyzeDistBundle(VALID_INDEX_HTML, VALID_ASSETS);
    expect(report.errors).toEqual([]);
    expect(report.entryBytes).toBe(220_000);
    expect(report.startupBytes).toBe(520_000);
    expect(report.entryReductionPct).toBeGreaterThanOrEqual(BUNDLE_BUDGET_CONSTANTS.MIN_REDUCTION_PCT);
    expect(report.lazyChunks).toHaveLength(5);
  });

  it('bao loi khi phat hien font thua, thieu lazy chunk, preload nham hoac vuot nguong', () => {
    const htmlWithLazyPreload = `${VALID_INDEX_HTML}\n<link rel="modulepreload" href="/assets/MealDetailPage-222.js">`;
    const bloatedAssets = [
      { name: 'index-abc.js', size: 580_000 },
      { name: 'vendor-react-123.js', size: 200_000 },
      { name: 'vendor-f7-456.js', size: 250_000 },
      { name: 'MetricsHistoryPage-111.js', size: 8_000 },
      { name: 'MealDetailPage-222.js', size: 7_500 },
      { name: 'Framework7Icons-Regular.woff2', size: 539_000 },
    ];

    const report = analyzeDistBundle(htmlWithLazyPreload, bloatedAssets);
    expect(report.errors.some((e: string) => e.includes('Entry JS'))).toBe(true);
    expect(report.errors.some((e: string) => e.includes('Startup JS'))).toBe(true);
    expect(report.errors.some((e: string) => e.includes('Framework7Icons-Regular.woff2'))).toBe(true);
    expect(report.errors.some((e: string) => e.includes('BackupRestorePage-'))).toBe(true);
    expect(report.errors.some((e: string) => e.includes('MealDetailPage-222.js'))).toBe(true);
  });
});
