import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');

export const BUNDLE_BUDGET_CONSTANTS = Object.freeze({
  BASELINE_ENTRY_JS_BYTES: 908_556,
  BASELINE_STARTUP_JS_BYTES: 1_410_389,
  MAX_ENTRY_JS_BYTES: 540_000,
  MAX_STARTUP_JS_BYTES: 985_000,
  MIN_REDUCTION_PCT: 40,
  FORBIDDEN_ASSET_PATTERN: /framework7icons/i,
  REQUIRED_LAZY_PAGE_PREFIXES: [
    'MetricsHistoryPage-',
    'MealDetailPage-',
    'BackupRestorePage-',
    'CustomFoodsPage-',
    'BodyProfilePage-',
  ],
});

function findEntryFile(indexHtml) {
  const match = /<script type="module"[^>]*src="\/assets\/([^" ]+\.js)">/.exec(indexHtml);
  return match ? match[1] : null;
}

function findPreloadFiles(indexHtml) {
  const files = [];
  const regex = /<link rel="modulepreload"[^>]*href="\/assets\/([^" ]+\.js)"/g;
  let match;
  while ((match = regex.exec(indexHtml)) !== null) {
    files.push(match[1]);
  }
  return files;
}

export function analyzeDistBundle(indexHtml, assets) {
  const errors = [];
  const sizeByName = new Map(assets.map((asset) => [asset.name, asset.size]));

  const entryFile = findEntryFile(indexHtml);
  const entryBytes = entryFile ? (sizeByName.get(entryFile) ?? 0) : 0;

  if (!entryFile) {
    errors.push('Khong tim thay script type="module" trong dist/index.html.');
  } else if (entryBytes > BUNDLE_BUDGET_CONSTANTS.MAX_ENTRY_JS_BYTES) {
    errors.push(
      `Entry JS ${entryFile} = ${entryBytes} byte, vuot qua nguong ${BUNDLE_BUDGET_CONSTANTS.MAX_ENTRY_JS_BYTES} byte.`,
    );
  }

  const entryReductionPct = Number(
    ((1 - entryBytes / BUNDLE_BUDGET_CONSTANTS.BASELINE_ENTRY_JS_BYTES) * 100).toFixed(1),
  );
  if (entryFile && entryReductionPct < BUNDLE_BUDGET_CONSTANTS.MIN_REDUCTION_PCT) {
    errors.push(
      `Muc giam Entry JS (${entryReductionPct}%) thap hon nguong toi thieu ${BUNDLE_BUDGET_CONSTANTS.MIN_REDUCTION_PCT}%.`,
    );
  }

  const preloadFiles = findPreloadFiles(indexHtml);
  const startupBytes = preloadFiles.reduce(
    (sum, fileName) => sum + (sizeByName.get(fileName) ?? 0),
    entryBytes,
  );
  const startupReductionPct = Number(
    ((1 - startupBytes / BUNDLE_BUDGET_CONSTANTS.BASELINE_STARTUP_JS_BYTES) * 100).toFixed(1),
  );

  if (startupBytes > BUNDLE_BUDGET_CONSTANTS.MAX_STARTUP_JS_BYTES) {
    errors.push(
      `Tong Startup JS = ${startupBytes} byte, vuot qua nguong ${BUNDLE_BUDGET_CONSTANTS.MAX_STARTUP_JS_BYTES} byte.`,
    );
  }

  const forbiddenAssets = assets
    .filter((asset) => BUNDLE_BUDGET_CONSTANTS.FORBIDDEN_ASSET_PATTERN.test(asset.name))
    .map((asset) => asset.name);
  if (forbiddenAssets.length > 0) {
    errors.push(`Con font khong dung: ${forbiddenAssets.join(', ')}.`);
  }

  const eagerStartupFiles = new Set([entryFile, ...preloadFiles].filter(Boolean));
  const lazyChunks = [];
  for (const prefix of BUNDLE_BUDGET_CONSTANTS.REQUIRED_LAZY_PAGE_PREFIXES) {
    const matches = assets.filter((asset) => asset.name.startsWith(prefix) && asset.name.endsWith('.js'));
    if (matches.length === 0) {
      errors.push(`Thieu lazy chunk cho ${prefix}.`);
      continue;
    }
    for (const match of matches) {
      lazyChunks.push(match.name);
      if (eagerStartupFiles.has(match.name)) {
        errors.push(`Lazy chunk ${match.name} duoc preload trong index.html, khong duoc tach tai luoi.`);
      }
    }
  }

  return {
    entryFile,
    entryBytes,
    entryReductionPct,
    preloadFiles,
    startupBytes,
    startupReductionPct,
    forbiddenAssets,
    lazyChunks,
    errors,
  };
}

function runCli() {
  if (!fs.existsSync(DIST_DIR) || !fs.existsSync(INDEX_HTML_PATH) || !fs.existsSync(ASSETS_DIR)) {
    console.error('Thu muc dist chua duoc xay dung day du. Hay chay vite build truoc.');
    process.exit(1);
  }

  const indexHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const assets = fs.readdirSync(ASSETS_DIR).map((name) => ({
    name,
    size: fs.statSync(path.join(ASSETS_DIR, name)).size,
  }));

  const report = analyzeDistBundle(indexHtml, assets);

  console.log(
    `Entry JS: ${report.entryFile ?? 'N/A'} = ${report.entryBytes} bytes (giam ${report.entryReductionPct}% so voi ${BUNDLE_BUDGET_CONSTANTS.BASELINE_ENTRY_JS_BYTES} bytes)`,
  );
  console.log(
    `Startup JS: ${report.startupBytes} bytes (giam ${report.startupReductionPct}% so voi ${BUNDLE_BUDGET_CONSTANTS.BASELINE_STARTUP_JS_BYTES} bytes)`,
  );
  console.log(`Lazy chunks: ${report.lazyChunks.join(', ') || 'khong'}`);
  console.log(`Framework7Icons: ${report.forbiddenAssets.join(', ') || 'khong'}`);

  if (report.errors.length > 0) {
    console.error('Loi kiem tra ngan sach bundle:');
    for (const err of report.errors) {
      console.error(`- ${err}`);
    }
    process.exit(1);
  }

  console.log('check-bundle-budget.mjs: PASS');
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runCli();
}
