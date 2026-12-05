import React, { useEffect, useState } from 'react';
import { f7, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon, WifiOffIcon } from '../../components/ui';

interface CookingVideoModalProps {
  opened: boolean;
  mealName: string;
  embedUrl: string | null;
  onClose: () => void;
}

function readNavigatorOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

/**
 * Modal phát Video hướng dẫn nhúng `youtube-nocookie.com` tỉ lệ 16:9.
 * Chỉ mount `<iframe>` khi mở & có mạng; unmount hoàn toàn khi đóng để dừng phát ngay lập tức.
 */
export function CookingVideoModal({ opened, mealName, embedUrl, onClose }: CookingVideoModalProps) {
  const [isOnline, setIsOnline] = useState<boolean>(readNavigatorOnline);

  useEffect(() => {
    if (!opened) {
      return;
    }
    setIsOnline(readNavigatorOnline());

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [opened]);

  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-video-sheet');
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  return (
    <Sheet
      className="fm-video-sheet"
      opened={opened}
      onSheetClosed={onClose}
      backdrop
      closeByBackdropClick
      style={{ height: 'auto', maxHeight: '85vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
    >
      <div className="fm-sheet-handle" />
      <div className="fm-sheet-head">
        <h2 className="fm-sheet-title">Video hướng dẫn</h2>
        <button
          type="button"
          aria-label="Đóng video hướng dẫn"
          className="fm-sheet-close"
          onClick={handleClose}
        >
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        {opened && (
          <div style={{ padding: '4px 16px 0' }}>
            <div className="fm-video-frame">
              {!isOnline ? (
                <div className="fm-video-offline" role="status">
                  <div className="fm-video-offline-icon">
                    <WifiOffIcon size={24} />
                  </div>
                  <div className="fm-video-offline-title">Không có kết nối Internet</div>
                  <div className="fm-video-offline-sub">
                    Vui lòng kết nối Internet để phát video hướng dẫn cho món {mealName}.
                  </div>
                </div>
              ) : embedUrl ? (
                <iframe
                  className="fm-video-iframe"
                  src={embedUrl}
                  title={`Video hướng dẫn: ${mealName}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : null}
            </div>
            <div style={{ marginTop: '12px', fontSize: '15px', fontWeight: 700, lineHeight: 1.35 }}>
              {mealName}
            </div>
          </div>
        )}
      </PageContent>
    </Sheet>
  );
}
