export const BUNDLE_BUDGET_CONSTANTS: Readonly<{
  BASELINE_ENTRY_JS_BYTES: number;
  BASELINE_STARTUP_JS_BYTES: number;
  MAX_ENTRY_JS_BYTES: number;
  MAX_STARTUP_JS_BYTES: number;
  MIN_REDUCTION_PCT: number;
  FORBIDDEN_ASSET_PATTERN: RegExp;
  REQUIRED_LAZY_PAGE_PREFIXES: readonly string[];
}>;

export interface BundleAssetEntry {
  name: string;
  size: number;
}

export interface BundleBudgetReport {
  entryFile: string | null;
  entryBytes: number;
  entryReductionPct: number;
  preloadFiles: string[];
  startupBytes: number;
  startupReductionPct: number;
  forbiddenAssets: string[];
  lazyChunks: string[];
  errors: string[];
}

export function analyzeDistBundle(
  indexHtml: string,
  assets: BundleAssetEntry[],
): BundleBudgetReport;
