import React from 'react';
import { Block, f7, List, ListInput, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon, SegmentedTabs, SheetPortal } from '../../components/ui';
import { AUTH_CONSTANTS } from '../../config/constants';
import { useAuthSheet, type AuthSheetMode } from './useAuthSheet';

interface AuthSheetModalProps {
  opened: boolean;
  onClose: () => void;
}

const AUTH_MODE_OPTIONS: ReadonlyArray<{ id: AuthSheetMode; label: string }> = [
  { id: 'signin', label: 'Đăng nhập' },
  { id: 'signup', label: 'Đăng ký' },
];

function GoogleBrandGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.11c.95-2.84 3.6-4.95 6.72-4.95z"
      />
    </svg>
  );
}

export function AuthSheetModal({ opened, onClose }: AuthSheetModalProps) {
  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-auth-sheet');
    } catch {
      // Ignore in jsdom test environment
    }
    onClose();
  };

  const {
    mode,
    setMode,
    email,
    setEmail,
    password,
    setPassword,
    errorMessage,
    infoMessage,
    pendingConfirmationEmail,
    duplicateEmailDetected,
    resendCooldownSeconds,
    resetCooldownSeconds,
    authConfigured,
    authBusy,
    submitGoogle,
    submitEmail,
    resendConfirmation,
    openResetMode,
    triggerResetForDuplicateEmail,
    switchToSignIn,
  } = useAuthSheet(opened, handleClose);

  return (
    <SheetPortal>
      <Sheet
        className="fm-auth-sheet"
        opened={opened}
        onSheetClosed={onClose}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{
          height: 'auto',
          maxHeight: '88vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">Tài khoản MealPilot</h2>
          <button
            type="button"
            aria-label="Đóng đăng nhập"
            className="fm-sheet-close"
            onClick={handleClose}
          >
            <CloseXIcon />
          </button>
        </div>

        <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
          {!authConfigured && (
            <div className="fm-auth-notice" role="status">
              {AUTH_CONSTANTS.UNCONFIGURED_MESSAGE}
            </div>
          )}

          <div style={{ padding: '4px 16px 12px' }}>
            <button
              type="button"
              className="fm-auth-google-btn"
              disabled={authBusy}
              onClick={() => void submitGoogle()}
            >
              <GoogleBrandGlyph />
              <span>Tiếp tục với Google</span>
            </button>
          </div>

          <div className="fm-auth-divider">
            <span>hoặc dùng Email</span>
          </div>

          {mode !== 'reset' && (
            <div style={{ padding: '4px 16px 6px' }}>
              <SegmentedTabs
                options={AUTH_MODE_OPTIONS}
                value={mode}
                onChange={setMode}
                layoutGroupId="auth-mode-tabs"
                compact
                ariaLabel="Chế độ xác thực Email"
              />
            </div>
          )}

          {mode === 'reset' && (
            <div className="fm-auth-reset-caption">
              Nhập email để nhận liên kết đặt hoặc tạo mật khẩu mới. Nếu bạn từng đăng nhập bằng Google, thao tác này giúp bạn đăng nhập thêm bằng Email mà vẫn giữ nguyên dữ liệu.
            </div>
          )}

          {errorMessage && (
            <div className="fm-auth-feedback is-error" role="alert">
              {errorMessage}
            </div>
          )}

          {infoMessage && (
            <div className="fm-auth-feedback is-info" role="status">
              {infoMessage}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitEmail();
            }}
            noValidate
          >
            <List strongIos insetIos dividersIos style={{ margin: '8px 0 12px' }}>
              <ListInput
                inputId="auth-email-input"
                label="Email"
                type="email"
                placeholder="ten@example.com"
                autocomplete="email"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                value={email}
                onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                onChange={(e) => setEmail((e.target as HTMLInputElement).value)}
              />
              {mode !== 'reset' && (
                <ListInput
                  inputId="auth-password-input"
                  label="Mật khẩu"
                  type="password"
                  placeholder="Tối thiểu 6 ký tự"
                  autocomplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                  onChange={(e) => setPassword((e.target as HTMLInputElement).value)}
                />
              )}
            </List>

            <Block style={{ marginTop: '8px' }}>
              {mode === 'reset' ? (
                <button
                  type="submit"
                  className="fm-btn-primary"
                  data-auth-reset-submit="true"
                  disabled={authBusy || resetCooldownSeconds > 0}
                >
                  {authBusy
                    ? 'Đang xử lý...'
                    : resetCooldownSeconds > 0
                      ? `Gửi lại liên kết (${resetCooldownSeconds}s)`
                      : 'Gửi liên kết đặt mật khẩu'}
                </button>
              ) : (
                <button
                  type="submit"
                  className="fm-btn-primary"
                  data-auth-submit="true"
                  disabled={authBusy}
                >
                  {authBusy
                    ? 'Đang xử lý...'
                    : mode === 'signin'
                      ? 'Đăng nhập bằng Email'
                      : 'Đăng ký tài khoản'}
                </button>
              )}
            </Block>
          </form>

          {mode === 'signin' && (
            <div className="fm-auth-resend-box">
              <button
                type="button"
                className="fm-auth-link-btn"
                data-auth-forgot="true"
                onClick={openResetMode}
              >
                Quên mật khẩu?
              </button>
            </div>
          )}

          {mode === 'reset' && (
            <div className="fm-auth-resend-box">
              <button
                type="button"
                className="fm-auth-link-btn"
                onClick={switchToSignIn}
              >
                Quay lại Đăng nhập
              </button>
            </div>
          )}

          {mode === 'signup' && duplicateEmailDetected && (
            <div className="fm-auth-helper-box">
              <div className="fm-auth-helper-text">
                Nếu bạn đã đăng nhập bằng Google với email này, hãy chọn Tiếp tục với Google ở trên hoặc đặt mật khẩu để đăng nhập thêm bằng Email.
              </div>
              <button
                type="button"
                className="fm-btn-soft"
                data-auth-duplicate-reset="true"
                disabled={authBusy}
                onClick={() => void triggerResetForDuplicateEmail()}
              >
                Đặt mật khẩu cho email này
              </button>
              <button
                type="button"
                className="fm-auth-link-btn"
                onClick={switchToSignIn}
              >
                Chuyển sang Đăng nhập
              </button>
            </div>
          )}

          {pendingConfirmationEmail && (
            <div className="fm-auth-resend-box">
              <button
                type="button"
                className="fm-btn-soft"
                data-auth-resend="true"
                disabled={authBusy || resendCooldownSeconds > 0}
                onClick={() => void resendConfirmation()}
              >
                {resendCooldownSeconds > 0
                  ? `Gửi lại email xác nhận (${resendCooldownSeconds}s)`
                  : 'Gửi lại email xác nhận'}
              </button>
              {mode === 'signup' && (
                <button
                  type="button"
                  className="fm-auth-link-btn"
                  onClick={switchToSignIn}
                >
                  Đã xác nhận? Chuyển sang Đăng nhập
                </button>
              )}
            </div>
          )}
        </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default AuthSheetModal;
