import React from 'react';
import { Block, List, ListInput, Page, View } from 'framework7-react';
import { LockGlyphIcon } from '../../components/ui';
import { useAppStore } from '../../store/useAppStore';
import { usePasswordSheet } from './usePasswordSheet';

export function PasswordRecoveryPage() {
  const clearPasswordRecovery = useAppStore((s) => s.clearPasswordRecovery);
  const signOut = useAppStore((s) => s.signOut);

  const {
    authUser,
    authBusy,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    errorMessage,
    submitPassword,
  } = usePasswordSheet(true, () => {});

  const handleCancel = () => {
    clearPasswordRecovery();
    void signOut();
  };

  return (
    <View main>
      <Page noNavbar name="password-recovery" className="fm-onboarding-page">
        <div className="fm-onboarding-shell" data-testid="password-recovery-screen">
          <div className="fm-onboarding-hero">
            <div className="fm-onboarding-hero-badge">
              <LockGlyphIcon size={26} />
            </div>
            <h1 className="fm-onboarding-title">Đặt mật khẩu mới</h1>
            <p className="fm-onboarding-subtitle">
              {authUser?.email
                ? `Nhập mật khẩu mới cho tài khoản ${authUser.email}.`
                : 'Nhập mật khẩu mới để hoàn tất khôi phục.'}
            </p>
          </div>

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

          <div className="fm-auth-resend-box">
            <button
              type="button"
              className="fm-auth-link-btn"
              data-recovery-cancel="true"
              disabled={authBusy}
              onClick={handleCancel}
            >
              Hủy và quay lại
            </button>
          </div>
        </div>
      </Page>
    </View>
  );
}

export default PasswordRecoveryPage;
