import React, { useEffect, useState } from 'react';
import { Block, f7, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon } from '../../components/ui/ModernIcons';
import { SheetPortal } from '../../components/ui/SheetPortal';
import { COMMUNITY_CATALOG_CONSTANTS } from '../../config/constants';
import type { CommunityReportTargetType } from '../../core/community-catalog';
import { ContributorByline } from './ContributorByline';

export interface CommunityReportTarget {
  targetType: CommunityReportTargetType;
  targetId: string;
  ownerId: string;
  name: string;
  contributorName: string;
  contributorAvatarUrl?: string;
}

interface CommunityReportSheetProps {
  target: CommunityReportTarget | null;
  sheetClassName: string;
  submitting: boolean;
  onSubmit: (reason: string) => Promise<boolean> | boolean;
  onClose: () => void;
}

export function CommunityReportSheet({
  target,
  sheetClassName,
  submitting,
  onSubmit,
  onClose,
}: CommunityReportSheetProps) {
  const [selectedReason, setSelectedReason] = useState<string>(
    COMMUNITY_CATALOG_CONSTANTS.REPORT_REASON_OPTIONS[0],
  );

  useEffect(() => {
    if (target) {
      setSelectedReason(COMMUNITY_CATALOG_CONSTANTS.REPORT_REASON_OPTIONS[0]);
    }
  }, [target]);

  const handleClose = () => {
    try {
      f7?.sheet?.close(`.${sheetClassName}`);
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const handleSubmit = async () => {
    const ok = await onSubmit(selectedReason);
    if (ok) {
      handleClose();
    }
  };

  const title =
    target?.targetType === 'ingredient'
      ? 'Báo cáo nguyên liệu cộng đồng'
      : 'Báo cáo món cộng đồng';

  return (
    <SheetPortal>
      <Sheet
        className={`fm-community-report-sheet ${sheetClassName}`}
        containerEl=".framework7-root"
        opened={target !== null}
        onSheetClosed={onClose}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{
          height: 'auto',
          maxHeight: '84vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">{title}</h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại báo cáo"
            className="fm-sheet-close"
            onClick={handleClose}
          >
            <CloseXIcon />
          </button>
        </div>

        {target && (
          <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
            <div className="fm-community-report-item-box">
              <div className="fm-community-report-item-name">{target.name}</div>
              <ContributorByline
                displayName={target.contributorName}
                avatarUrl={target.contributorAvatarUrl}
              />
            </div>

            <div className="fm-community-report-reasons" role="radiogroup" aria-label="Lý do báo cáo">
              {COMMUNITY_CATALOG_CONSTANTS.REPORT_REASON_OPTIONS.map((reason) => {
                const active = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`fm-community-report-reason-btn ${active ? 'is-active' : ''}`}
                    onClick={() => setSelectedReason(reason)}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>

            <p className="fm-community-report-note">
              Mỗi tài khoản chỉ báo cáo tối đa 1 lần cho mỗi mục. Nội dung nhận nhiều báo cáo sẽ được tạm ẩn khỏi Cộng đồng để kiểm tra.
            </p>

            <Block style={{ marginTop: '14px' }}>
              <button
                type="button"
                className="fm-btn-primary"
                disabled={submitting}
                onClick={() => void handleSubmit()}
              >
                {submitting ? 'Đang gửi...' : 'Gửi báo cáo'}
              </button>
              <button
                type="button"
                className="fm-btn-soft"
                style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                disabled={submitting}
                onClick={handleClose}
              >
                Hủy
              </button>
            </Block>
          </PageContent>
        )}
      </Sheet>
    </SheetPortal>
  );
}
