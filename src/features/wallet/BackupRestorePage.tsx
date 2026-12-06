import React, { useRef, useState } from 'react';
import { Block, BlockTitle, f7 } from 'framework7-react';
import { motion } from 'motion/react';
import { SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import { DownloadFileIcon, UploadFileIcon } from '../../components/ui';
import { BACKUP_CONSTANTS } from '../../config/constants';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { useBackupRestore } from './useBackupRestore';

interface BackupRestorePageProps {
  f7router?: SubpageRouterLike;
}

function readBackupFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Không thể đọc tệp bản sao lưu'));
    reader.readAsText(file);
  });
}

function triggerBlobDownload(json: string, filename: string): void {
  const blob = new Blob([json], { type: BACKUP_CONSTANTS.MIME_TYPE });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function BackupRestorePage({ f7router }: BackupRestorePageProps) {
  const { createBackup, parseBackup, restoreBackup, notifyBackupExported, notifyBackupError } =
    useBackupRestore();
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const { json, filename } = createBackup();
      const canUseFileShare =
        typeof File !== 'undefined' &&
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        typeof navigator.share === 'function';

      if (canUseFileShare) {
        const file = new File([json], filename, { type: BACKUP_CONSTANTS.MIME_TYPE });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: BACKUP_CONSTANTS.SHARE_TITLE,
            });
            notifyBackupExported();
            return;
          } catch (shareErr) {
            if (shareErr instanceof Error && shareErr.name === 'AbortError') {
              return;
            }
            // Fallback sang tải file qua blob nếu Web Share bị từ chối trên desktop/webview
          }
        }
      }

      triggerBlobDownload(json, filename);
      notifyBackupExported();
    } catch (err) {
      notifyBackupError(
        `Không thể xuất bản sao lưu: ${err instanceof Error ? err.message : 'Lỗi không xác định'}`,
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleRestoreFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setIsRestoring(true);
    try {
      const rawText = await readBackupFileText(file);
      const parsed = parseBackup(rawText);
      if (!parsed.ok) {
        notifyBackupError(parsed.message);
        return;
      }

      f7.dialog
        .create({
          title: 'Xác nhận khôi phục',
          text: 'Toàn bộ dữ liệu hiện tại sẽ được thay thế bằng nội dung từ bản sao lưu này. Bạn có chắc chắn muốn tiếp tục?',
          buttons: [
            { text: 'Hủy' },
            {
              text: 'Khôi phục',
              strong: true,
              onClick: () => {
                restoreBackup(parsed.state);
              },
            },
          ],
        })
        .open();
    } catch (err) {
      notifyBackupError(
        `Không thể đọc bản sao lưu: ${err instanceof Error ? err.message : 'Lỗi không xác định'}`,
      );
    } finally {
      input.value = '';
      setIsRestoring(false);
    }
  };

  return (
    <>
      <SubpageHeader title="Sao lưu & Khôi phục" f7router={f7router} />

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Bản sao lưu dữ liệu cục bộ</BlockTitle>
          <div className="fm-bento-card">
            <div className="fm-sync-steps">
              <div className="fm-sync-step">
                <span className="fm-sync-step-num">1</span>
                <div>
                  Xuất toàn bộ <strong>Hồ sơ cơ thể</strong>, lịch sử <strong>Chỉ số cơ thể</strong>,{' '}
                  <strong>Thực đơn tuần</strong>, <strong>Mục đi chợ</strong>, <strong>Ví điểm</strong> và cấu
                  hình đồng bộ thành một <strong>Bản sao lưu</strong> JSON duy nhất.
                </div>
              </div>
              <div className="fm-sync-step">
                <span className="fm-sync-step-num">2</span>
                <div>
                  Trên iOS PWA, hệ thống ưu tiên mở bảng chia sẻ để lưu thẳng vào <strong>Tệp (Files)</strong>; trên
                  trình duyệt desktop sẽ tự động tải file <code>.json</code>.
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
          <Block style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
            <button
              type="button"
              className="button button-fill button-round button-large"
              disabled={isExporting}
              onClick={() => void handleExportBackup()}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <DownloadFileIcon size={16} />
                <span>{isExporting ? 'Đang tạo bản sao lưu...' : 'Xuất bản sao lưu'}</span>
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(event) => void handleRestoreFileChange(event)}
            />

            <button
              type="button"
              className="button button-outline button-round button-large"
              disabled={isRestoring}
              onClick={() => fileInputRef.current?.click()}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <UploadFileIcon size={16} />
                <span>{isRestoring ? 'Đang đọc bản sao lưu...' : 'Khôi phục từ bản sao lưu'}</span>
              </span>
            </button>
          </Block>
        </motion.div>
      </motion.div>
    </>
  );
}

export default BackupRestorePage;
