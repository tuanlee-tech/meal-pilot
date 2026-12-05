// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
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
