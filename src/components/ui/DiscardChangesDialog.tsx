import React, { useEffect } from 'react';

interface DiscardChangesDialogProps {
  opened: boolean;
  titleId?: string;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

export function DiscardChangesDialog({
  opened,
  titleId = 'discard-changes-dialog-title',
  onDiscard,
  onKeepEditing,
}: DiscardChangesDialogProps) {
  useEffect(() => {
    if (!opened || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onKeepEditing();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [opened, onKeepEditing]);

  if (!opened) return null;

  return (
    <>
      <div
        className="dialog-backdrop fm-confirm-dialog-backdrop backdrop-in"
        onClick={(e) => {
          e.stopPropagation();
          onKeepEditing();
        }}
      />
      <div
        className="dialog dialog-buttons-2 fm-confirm-dialog modal-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ display: 'block' }}
      >
        <div className="dialog-inner">
          <div id={titleId} className="dialog-title">
            Bỏ thay đổi?
          </div>
          <div className="dialog-text">
            Các nội dung bạn vừa nhập chưa được lưu sẽ bị mất.
          </div>
        </div>
        <div className="dialog-buttons">
          <button
            type="button"
            className="dialog-button is-secondary"
            onClick={onKeepEditing}
          >
            Tiếp tục sửa
          </button>
          <button
            type="button"
            className="dialog-button is-destructive"
            onClick={onDiscard}
          >
            Bỏ
          </button>
        </div>
      </div>
    </>
  );
}
