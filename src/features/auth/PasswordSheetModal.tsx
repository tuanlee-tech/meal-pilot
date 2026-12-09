import React from 'react';
import { Block, f7, List, ListInput, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon, SheetPortal } from '../../components/ui';
import { usePasswordSheet } from './usePasswordSheet';

interface PasswordSheetModalProps {
  opened: boolean;
  onClose: () => void;
}

export function PasswordSheetModal({ opened, onClose }: PasswordSheetModalProps) {
  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-password-sheet');
    } catch {
      // Ignore in jsdom test environment
    }
    onClose();
  };

  const {
    authBusy,
    hasPassword,
    isRecovery,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    errorMessage,
    submitPassword,
  } = usePasswordSheet(opened, handleClose);

  const title = isRecovery
    ? 'Đặt lại mật khẩu'
    : hasPassword
      ? 'Đổi mật khẩu'
      : 'Đặt mật khẩu đăng nhập';

  const caption = isRecovery
    ? 'Nhập mật khẩu mới cho tài khoản của bạn để hoàn tất khôi phục.'
    : hasPassword
      ? 'Cập nhật mật khẩu mới cho tài khoản Email của bạn.'
      : 'Tạo mật khẩu để bạn có thể đăng nhập thêm bằng Email bên cạnh Google mà vẫn giữ nguyên dữ liệu.';

  return (
    <SheetPortal>
      <Sheet
        className="fm-password-sheet"
        opened={opened}
        onSheetClosed={onClose}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{
          height: 'auto',
          maxHeight: '82vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">{title}</h2>
          <button
            type="button"
            aria-label="Đóng đặt mật khẩu"
            className="fm-sheet-close"
            onClick={handleClose}
          >
            <CloseXIcon />
          </button>
        </div>

        <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
          <div className="fm-auth-reset-caption">{caption}</div>

          {errorMessage && (
            <div className="fm-auth-feedback is-error" role="alert">
              {errorMessage}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitPassword();
            }}
            noValidate
          >
            <List strongIos insetIos dividersIos style={{ margin: '8px 0 12px' }}>
              <ListInput
                inputId="auth-new-password-input"
                label="Mật khẩu mới"
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                autocomplete="new-password"
                value={newPassword}
                onInput={(e) => setNewPassword((e.target as HTMLInputElement).value)}
                onChange={(e) => setNewPassword((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="auth-confirm-password-input"
                label="Xác nhận mật khẩu"
                type="password"
                placeholder="Nhập lại mật khẩu mới"
                autocomplete="new-password"
                value={confirmPassword}
                onInput={(e) => setConfirmPassword((e.target as HTMLInputElement).value)}
                onChange={(e) => setConfirmPassword((e.target as HTMLInputElement).value)}
              />
            </List>

            <Block style={{ marginTop: '8px' }}>
              <button
                type="submit"
                className="fm-btn-primary"
                data-password-submit="true"
                disabled={authBusy}
              >
                {authBusy ? 'Đang lưu...' : 'Lưu mật khẩu'}
              </button>
            </Block>
          </form>
        </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default PasswordSheetModal;
