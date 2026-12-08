import { describe, expect, it, vi } from 'vitest';
import { checkForPwaUpdateNow, initPwaAutoUpdater } from '../pwa-updater';

function createEventTargetMock() {
  const listeners = new Map<string, Set<EventListener>>();
  return {
    addEventListener(type: string, listener: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: EventListener) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string, event: Record<string, unknown> = {}) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event as unknown as Event);
      }
    },
  };
}

describe('pwa-updater', () => {
  it('đăng ký /sw.js với updateViaCache: none và kiểm tra cập nhật khi visibilitychange (có throttle 30s, bỏ qua khi offline)', async () => {
    const updateMock = vi.fn().mockResolvedValue(undefined);
    const registerMock = vi.fn().mockResolvedValue({
      installing: null,
      waiting: null,
      update: updateMock,
    });
    const swTarget = createEventTargetMock();
    const docTarget = createEventTargetMock();
    const winTarget = createEventTargetMock();

    let nowMs = 1_000;
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: null,
        register: registerMock,
        addEventListener: swTarget.addEventListener,
        removeEventListener: swTarget.removeEventListener,
      },
    };
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: docTarget.addEventListener,
      removeEventListener: docTarget.removeEventListener,
    };
    const win = {
      addEventListener: winTarget.addEventListener,
      removeEventListener: winTarget.removeEventListener,
      location: { reload: vi.fn() },
      setInterval: vi.fn().mockReturnValue(1) as unknown as typeof setInterval,
      clearInterval: vi.fn() as unknown as typeof clearInterval,
    };

    const cleanup = initPwaAutoUpdater({
      enabled: true,
      navigator: nav,
      document: doc,
      window: win,
      now: () => nowMs,
      throttleMs: 30_000,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(registerMock).toHaveBeenCalledWith('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    expect(updateMock).toHaveBeenCalledTimes(1);

    // Trong vòng 30s -> bị throttle
    nowMs = 10_000;
    docTarget.dispatch('visibilitychange');
    expect(updateMock).toHaveBeenCalledTimes(1);

    // Quá 30s nhưng offline -> bỏ qua
    nowMs = 45_000;
    nav.onLine = false;
    docTarget.dispatch('visibilitychange');
    expect(updateMock).toHaveBeenCalledTimes(1);

    // Online lại và quá 30s -> gọi update()
    nav.onLine = true;
    docTarget.dispatch('visibilitychange');
    expect(updateMock).toHaveBeenCalledTimes(2);

    cleanup();
  });

  it('controllerchange không reload ở lần cài đầu (controller === null) và chỉ reload 1 lần sau khi flush khi nâng cấp từ SW cũ', async () => {
    const flushMock = vi.fn().mockResolvedValue(undefined);
    const reloadFirst = vi.fn();
    const swFirst = createEventTargetMock();
    const docFirst = createEventTargetMock();
    const winFirst = createEventTargetMock();

    const cleanupFirst = initPwaAutoUpdater({
      enabled: true,
      navigator: {
        onLine: true,
        serviceWorker: {
          controller: null,
          register: vi.fn().mockResolvedValue({ update: vi.fn().mockResolvedValue(undefined) }),
          addEventListener: swFirst.addEventListener,
          removeEventListener: swFirst.removeEventListener,
        },
      },
      document: {
        visibilityState: 'visible',
        addEventListener: docFirst.addEventListener,
        removeEventListener: docFirst.removeEventListener,
      },
      window: {
        addEventListener: winFirst.addEventListener,
        removeEventListener: winFirst.removeEventListener,
        location: { reload: reloadFirst },
        setInterval: vi.fn().mockReturnValue(1) as unknown as typeof setInterval,
        clearInterval: vi.fn() as unknown as typeof clearInterval,
      },
      flushState: flushMock,
    });

    swFirst.dispatch('controllerchange');
    await Promise.resolve();
    expect(reloadFirst).not.toHaveBeenCalled();
    cleanupFirst();

    // Lần nâng cấp từ SW cũ (controller !== null)
    const reloadUpgrade = vi.fn();
    const swUpgrade = createEventTargetMock();
    const docUpgrade = createEventTargetMock();
    const winUpgrade = createEventTargetMock();

    const cleanupUpgrade = initPwaAutoUpdater({
      enabled: true,
      navigator: {
        onLine: true,
        serviceWorker: {
          controller: { scriptURL: '/sw.js' },
          register: vi.fn().mockResolvedValue({ update: vi.fn().mockResolvedValue(undefined) }),
          addEventListener: swUpgrade.addEventListener,
          removeEventListener: swUpgrade.removeEventListener,
        },
      },
      document: {
        visibilityState: 'visible',
        addEventListener: docUpgrade.addEventListener,
        removeEventListener: docUpgrade.removeEventListener,
      },
      window: {
        addEventListener: winUpgrade.addEventListener,
        removeEventListener: winUpgrade.removeEventListener,
        location: { reload: reloadUpgrade },
        setInterval: vi.fn().mockReturnValue(2) as unknown as typeof setInterval,
        clearInterval: vi.fn() as unknown as typeof clearInterval,
      },
      flushState: flushMock,
    });

    swUpgrade.dispatch('controllerchange');
    swUpgrade.dispatch('controllerchange');
    await Promise.resolve();
    await Promise.resolve();

    expect(flushMock).toHaveBeenCalledTimes(1);
    expect(reloadUpgrade).toHaveBeenCalledTimes(1);
    cleanupUpgrade();
  });

  it('checkForPwaUpdateNow trả về updating khi có waiting/installing và up_to_date khi không có bản mới', async () => {
    const postMessageMock = vi.fn();
    const regUpdating = {
      installing: null,
      waiting: { postMessage: postMessageMock },
      update: vi.fn().mockResolvedValue(undefined),
    };
    const resUpdating = await checkForPwaUpdateNow({
      navigator: {
        onLine: true,
        serviceWorker: {
          controller: {},
          register: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        },
      },
      registration: regUpdating,
    });
    expect(resUpdating).toBe('updating');
    expect(postMessageMock).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });

    const regUpToDate = {
      installing: null,
      waiting: null,
      update: vi.fn().mockResolvedValue(undefined),
    };
    const resUpToDate = await checkForPwaUpdateNow({
      navigator: {
        onLine: true,
        serviceWorker: {
          controller: {},
          register: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        },
      },
      registration: regUpToDate,
    });
    expect(resUpToDate).toBe('up_to_date');
  });
});
