// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { BACKUP_CONSTANTS, BACKUP_ERROR_MESSAGES } from '../../config/constants';
import { createBackupPayload } from '../../core/backup';
import { createDefaultAppState, loadAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

async function openBackupRestoreSubpage(container: HTMLElement) {
  const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
  expect(walletTab).not.toBeNull();
  fireEvent.click(walletTab!);

  const backupLink = container.querySelector('a.item-link[href="/backup-restore/"]');
  expect(backupLink).not.toBeNull();
  fireEvent.click(backupLink!);

  const exportBtn = await screen.findByRole('button', { name: /Xuất bản sao lưu/i });
  expect(container.querySelector('.page[data-name="backup-restore"] [aria-busy="true"]')).toBeNull();
  return exportBtn;
}

describe('Sao lưu & Khôi phục — Xuất Bản sao lưu JSON', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });

  it('ưu tiên gọi Web Share API với file JSON khi navigator.canShare({ files }) trả về true', async () => {
    const canShareMock = vi.fn(() => true);
    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'canShare', { value: canShareMock, configurable: true });
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true });

    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    const exportBtn = await openBackupRestoreSubpage(container);

    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(canShareMock).toHaveBeenCalledTimes(1);
      expect(shareMock).toHaveBeenCalledTimes(1);
    });

    const shareArg = shareMock.mock.calls[0][0] as { files: File[]; title?: string };
    expect(shareArg.files).toHaveLength(1);
    expect(shareArg.files[0].name).toMatch(/^mealpilot-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(shareArg.files[0].type).toBe('application/json');

    await screen.findByText(/Đã xuất bản sao lưu/i);

    const backBtn = container.querySelector('.page[data-name="backup-restore"] button.fm-back-btn');
    expect(backBtn).not.toBeNull();
    fireEvent.click(backBtn!);
  });

  it('fallback tải file .json qua blob link và hiện thông báo thành công khi không hỗ trợ Web Share files', async () => {
    Object.defineProperty(navigator, 'canShare', { value: vi.fn(() => false), configurable: true });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });

    const createObjectUrlMock = vi.fn(() => 'blob:mealpilot-test-backup');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true });

    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    const exportBtn = await openBackupRestoreSubpage(container);

    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:mealpilot-test-backup');
    });

    await screen.findByText(/Đã xuất bản sao lưu/i);
  });

  it('fallback tải file .json qua blob khi navigator.share bị từ chối (non-AbortError)', async () => {
    Object.defineProperty(navigator, 'canShare', { value: vi.fn(() => true), configurable: true });
    Object.defineProperty(navigator, 'share', {
      value: vi.fn().mockRejectedValue(new DOMException('Not allowed', 'NotAllowedError')),
      configurable: true,
    });

    const createObjectUrlMock = vi.fn(() => 'blob:mealpilot-fallback-backup');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true });
    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    const exportBtn = await openBackupRestoreSubpage(container);

    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:mealpilot-fallback-backup');
    });

    await screen.findByText(/Đã xuất bản sao lưu/i);
  });
});

function getRestoreFileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector(
    '.page[data-name="backup-restore"] input[type="file"]',
  ) as HTMLInputElement | null;
  expect(input).not.toBeNull();
  return input!;
}

function createJsonFile(content: string, name = 'backup.json'): File {
  const file = new File([content], name, { type: 'application/json' });
  if (typeof file.text !== 'function') {
    Object.defineProperty(file, 'text', {
      value: () => Promise.resolve(content),
      configurable: true,
    });
  }
  return file;
}

describe('Sao lưu & Khôi phục — Khôi phục từ Bản sao lưu JSON', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage?.clear?.();
    useAppStore.getState().resetAllData();
    useAppStore.setState({ onboardingCompleted: true });
    useAppStore.getState().clearToast();
  });

  it('hiển thị hộp thoại xác nhận khi chọn file hợp lệ và giữ nguyên dữ liệu nếu bấm Hủy', async () => {
    useAppStore.getState().setGasUrl('https://script.google.com/macros/s/existing-url/exec');
    const restoredState = {
      ...createDefaultAppState(),
      gasUrl: 'https://script.google.com/macros/s/new-backup-url/exec',
      themeMode: 'light' as const,
    };
    const payload = createBackupPayload(restoredState, '2026-12-06T09:00:00.000Z');

    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    await openBackupRestoreSubpage(container);

    const restoreBtn = await screen.findByRole('button', { name: /Khôi phục từ bản sao lưu/i });
    expect(restoreBtn).toBeInTheDocument();

    const fileInput = getRestoreFileInput(container);
    const file = createJsonFile(payload.json, payload.filename);
    fireEvent.change(fileInput, { target: { files: [file] } });

    await screen.findByText('Xác nhận khôi phục');
    const cancelBtn = await screen.findByText('Hủy');
    fireEvent.click(cancelBtn);

    expect(useAppStore.getState().gasUrl).toBe('https://script.google.com/macros/s/existing-url/exec');
  });

  it('ghi đè toàn bộ dữ liệu, lưu ngay xuống storage và hiện toast khi xác nhận Khôi phục', async () => {
    useAppStore.getState().setGasUrl('https://script.google.com/macros/s/old-url/exec');
    const targetState = {
      ...createDefaultAppState(),
      gasUrl: 'https://script.google.com/macros/s/restored-url/exec',
      earlyBirdFreeMode: true,
      customPrices: { ing_chicken_breast: 95 },
    };
    const payload = createBackupPayload(targetState, '2026-12-06T10:00:00.000Z');

    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    await openBackupRestoreSubpage(container);

    const fileInput = getRestoreFileInput(container);
    const file = createJsonFile(payload.json, payload.filename);
    fireEvent.change(fileInput, { target: { files: [file] } });

    await screen.findByText('Xác nhận khôi phục');
    const dialogButtons = Array.from(document.querySelectorAll('.dialog-button'));
    const confirmBtn = dialogButtons.find((btn) => btn.textContent?.trim() === 'Khôi phục');
    expect(confirmBtn).toBeDefined();
    fireEvent.click(confirmBtn!);

    await screen.findByText(/Đã khôi phục dữ liệu từ bản sao lưu!/i);

    expect(useAppStore.getState().gasUrl).toBe('https://script.google.com/macros/s/restored-url/exec');
    expect(useAppStore.getState().earlyBirdFreeMode).toBe(true);
    expect(useAppStore.getState().customPrices).toEqual({ ing_chicken_breast: 95 });

    const persisted = loadAppState();
    expect(persisted.gasUrl).toBe('https://script.google.com/macros/s/restored-url/exec');
    expect(persisted.earlyBirdFreeMode).toBe(true);
    expect(persisted.customPrices).toEqual({ ing_chicken_breast: 95 });
  });

  it('báo lỗi cụ thể và giữ nguyên dữ liệu khi chọn JSON hỏng, sai app hoặc phiên bản mới hơn', async () => {
    useAppStore.getState().setGasUrl('https://script.google.com/macros/s/safe-url/exec');

    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    await openBackupRestoreSubpage(container);

    const fileInput = getRestoreFileInput(container);

    // 1. Invalid JSON
    fireEvent.change(fileInput, { target: { files: [createJsonFile('{broken', 'broken.json')] } });
    await screen.findByText(BACKUP_ERROR_MESSAGES.INVALID_JSON);
    expect(useAppStore.getState().gasUrl).toBe('https://script.google.com/macros/s/safe-url/exec');

    // 2. Wrong app
    const wrongApp = JSON.stringify({
      app: 'not-mealpilot',
      backupVersion: BACKUP_CONSTANTS.VERSION,
      exportedAt: '2026-12-06T10:00:00.000Z',
      state: createDefaultAppState(),
    });
    fireEvent.change(fileInput, { target: { files: [createJsonFile(wrongApp, 'other.json')] } });
    await screen.findByText(BACKUP_ERROR_MESSAGES.INVALID_APP);
    expect(useAppStore.getState().gasUrl).toBe('https://script.google.com/macros/s/safe-url/exec');

    // 3. Newer version
    const newerVersion = JSON.stringify({
      app: BACKUP_CONSTANTS.APP_ID,
      backupVersion: BACKUP_CONSTANTS.VERSION + 1,
      exportedAt: '2026-12-06T10:00:00.000Z',
      state: createDefaultAppState(),
    });
    fireEvent.change(fileInput, { target: { files: [createJsonFile(newerVersion, 'future.json')] } });
    await screen.findByText('Bản sao lưu từ phiên bản mới hơn');
    expect(useAppStore.getState().gasUrl).toBe('https://script.google.com/macros/s/safe-url/exec');

    // 4. Invalid schema
    const invalidSchema = JSON.stringify({
      app: BACKUP_CONSTANTS.APP_ID,
      backupVersion: BACKUP_CONSTANTS.VERSION,
      exportedAt: '2026-12-06T10:00:00.000Z',
      state: { schemaVersion: 1 },
    });
    fireEvent.change(fileInput, { target: { files: [createJsonFile(invalidSchema, 'bad-schema.json')] } });
    await screen.findByText(BACKUP_ERROR_MESSAGES.INVALID_SCHEMA);
    expect(useAppStore.getState().gasUrl).toBe('https://script.google.com/macros/s/safe-url/exec');
  });
});
