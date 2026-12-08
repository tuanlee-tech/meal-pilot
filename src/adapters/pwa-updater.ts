import { flushPendingAppState } from '../storage/app-storage';

export type PwaUpdateCheckResult = 'offline' | 'unsupported' | 'updating' | 'up_to_date';

interface SwRegistrationLike {
  installing?: { state?: string } | null;
  waiting?: { postMessage: (message: unknown) => void } | null;
  update: () => Promise<unknown>;
}

interface SwContainerLike {
  controller: unknown;
  register: (scriptURL: string, options?: RegistrationOptions) => Promise<SwRegistrationLike>;
  getRegistration?: () => Promise<SwRegistrationLike | undefined>;
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

export interface PwaUpdaterHost {
  enabled?: boolean;
  navigator?: {
    onLine?: boolean;
    serviceWorker?: SwContainerLike;
  };
  document?: {
    visibilityState?: DocumentVisibilityState;
    addEventListener: (type: string, listener: EventListener) => void;
    removeEventListener: (type: string, listener: EventListener) => void;
  };
  window?: {
    addEventListener: (type: string, listener: EventListener) => void;
    removeEventListener: (type: string, listener: EventListener) => void;
    location: { reload: () => void };
    setInterval: typeof setInterval;
    clearInterval: typeof clearInterval;
  };
  flushState?: () => Promise<void> | void;
  now?: () => number;
  throttleMs?: number;
  intervalMs?: number;
}

const DEFAULT_THROTTLE_MS = 30_000;
const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;

let activeRegistration: SwRegistrationLike | null = null;
let controllerChangedSinceCheck = false;

export function initPwaAutoUpdater(options: PwaUpdaterHost = {}): () => void {
  const isProd = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.PROD);
  const enabled = options.enabled ?? isProd;
  const nav = options.navigator ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  const doc = options.document ?? (typeof document !== 'undefined' ? document : undefined);
  const win = options.window ?? (typeof window !== 'undefined' ? window : undefined);
  const sw = nav?.serviceWorker as SwContainerLike | undefined;

  if (!enabled || !sw || !doc || !win) {
    return () => {};
  }

  const flushState = options.flushState ?? flushPendingAppState;
  const now = options.now ?? (() => Date.now());
  const throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;

  const hadController = Boolean(sw.controller);
  let hasReloaded = false;
  let lastCheckAt = 0;

  const triggerUpdateCheck = (force = false) => {
    if (nav?.onLine === false) return;
    const current = now();
    if (!force && lastCheckAt > 0 && current - lastCheckAt < throttleMs) {
      return;
    }
    lastCheckAt = current;
    void activeRegistration?.update().catch(() => {
      // Bỏ qua lỗi mạng tạm thời khi kiểm tra cập nhật
    });
  };

  const onControllerChange: EventListener = () => {
    controllerChangedSinceCheck = true;
    if (!hadController || hasReloaded) return;
    hasReloaded = true;
    void Promise.resolve(flushState()).finally(() => {
      win.location.reload();
    });
  };

  const onVisibilityChange: EventListener = () => {
    if (doc.visibilityState === 'visible') {
      triggerUpdateCheck(false);
    }
  };

  const onPageShow: EventListener = (event) => {
    const persisted = Boolean((event as PageTransitionEvent | undefined)?.persisted);
    if (persisted) {
      triggerUpdateCheck(false);
    }
  };

  const onOnline: EventListener = () => {
    triggerUpdateCheck(false);
  };

  sw.addEventListener('controllerchange', onControllerChange);
  doc.addEventListener('visibilitychange', onVisibilityChange);
  win.addEventListener('pageshow', onPageShow);
  win.addEventListener('online', onOnline);

  const timerId = win.setInterval(() => {
    if (doc.visibilityState !== 'hidden') {
      triggerUpdateCheck(false);
    }
  }, intervalMs);

  void sw
    .register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then((registration) => {
      activeRegistration = registration;
      if (registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      triggerUpdateCheck(true);
    })
    .catch(() => {
      // Bỏ qua lỗi đăng ký SW trong môi trường không hỗ trợ
    });

  return () => {
    sw.removeEventListener('controllerchange', onControllerChange);
    doc.removeEventListener('visibilitychange', onVisibilityChange);
    win.removeEventListener('pageshow', onPageShow);
    win.removeEventListener('online', onOnline);
    win.clearInterval(timerId);
  };
}

export async function checkForPwaUpdateNow(
  options: Pick<PwaUpdaterHost, 'navigator'> & { registration?: SwRegistrationLike | null } = {},
): Promise<PwaUpdateCheckResult> {
  const nav = options.navigator ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  if (nav?.onLine === false) {
    return 'offline';
  }
  const sw = nav?.serviceWorker as SwContainerLike | undefined;
  if (!sw) {
    return 'unsupported';
  }

  let reg = options.registration ?? activeRegistration;
  if (!reg && typeof sw.getRegistration === 'function') {
    reg = (await sw.getRegistration().catch(() => undefined)) ?? null;
  }
  if (!reg) {
    return 'unsupported';
  }

  controllerChangedSinceCheck = false;
  await reg.update().catch(() => undefined);

  if (reg.waiting) {
    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    return 'updating';
  }
  if (reg.installing || controllerChangedSinceCheck) {
    return 'updating';
  }
  return 'up_to_date';
}
