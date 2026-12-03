import React, { useState } from 'react';
import { Block, BlockTitle, Button, f7, List, ListInput, Page } from 'framework7-react';
import { motion } from 'motion/react';
import { ChevronLeftIcon, CopyDocIcon } from '../../components/ui/ModernIcons';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { useWalletSync } from './useWalletSync';

interface SheetSyncPageProps {
  f7router?: { back: () => void };
}

export function SheetSyncPage({ f7router }: SheetSyncPageProps) {
  const { gasUrl, isSyncing, setGasUrl, pushToGoogleSheet, copyAppsScript } = useWalletSync();
  const [urlInput, setUrlInput] = useState(gasUrl);

  const goBack = () => {
    if (f7router) {
      f7router.back();
    } else {
      f7?.views?.current?.router?.back();
    }
  };

  return (
    <Page name="sheet-sync" noNavbar>
      <header className="fm-subpage-bar">
        <button type="button" aria-label="Quay lại" className="fm-back-btn" onClick={goBack}>
          <ChevronLeftIcon />
        </button>
        <h1 className="fm-subpage-title">Google Sheet DB</h1>
      </header>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Kết nối Web App Apps Script</BlockTitle>
          <List strongIos outlineIos insetIos dividersIos>
            <ListInput
              label="URL Web App (/exec)"
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={urlInput}
              clearButton
              onInput={(e) => setUrlInput((e.target as HTMLInputElement).value)}
            />
          </List>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
          <Block style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
            <Button
              fill
              round
              large
              disabled={isSyncing}
              onClick={() => {
                setGasUrl(urlInput);
                if (urlInput.trim()) void pushToGoogleSheet();
              }}
            >
              {isSyncing ? 'Đang đẩy dữ liệu...' : 'Lưu URL & Đồng bộ lên Sheet'}
            </Button>
            <button type="button" className="fm-secondary-btn" onClick={copyAppsScript}>
              <CopyDocIcon size={16} />
              <span>Sao chép mã Apps Script mẫu</span>
            </button>
          </Block>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Hướng dẫn nhanh 3 bước</BlockTitle>
          <div className="fm-bento-card">
          <div className="fm-sync-steps">
            <div className="fm-sync-step">
              <span className="fm-sync-step-num">1</span>
              <div>
                Tạo bảng tính mới tại <strong>sheets.new</strong>, mở menu <strong>Tiện ích mở rộng</strong> và chọn <strong>Apps Script</strong>.
              </div>
            </div>
            <div className="fm-sync-step">
              <span className="fm-sync-step-num">2</span>
              <div>
                Bấm <strong>Sao chép mã Apps Script mẫu</strong> ở trên rồi dán đè toàn bộ vào tệp <code>Code.gs</code>.
              </div>
            </div>
            <div className="fm-sync-step">
              <span className="fm-sync-step-num">3</span>
              <div>
                Chọn <strong>Triển khai</strong> dưới dạng <strong>Ứng dụng web</strong> (quyền truy cập: Ai cũng có quyền), sau đó dán đường dẫn <code>/exec</code> vào ô nhập ở trên.
              </div>
            </div>
          </div>
        </div>
        </motion.div>
      </motion.div>
    </Page>
  );
}
