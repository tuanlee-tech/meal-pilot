import { describe, expect, it } from 'vitest';
import { AUTH_CONSTANTS, STORAGE_KEYS } from '../../config/constants';
import {
  buildAuthScope,
  hasPasswordLogin,
  isPasswordRecoveryCallback,
  mapAuthErrorMessage,
  parseAuthCallbackError,
  resolveScopedStorageKey,
  validateEmailInput,
  validateEmailPasswordInput,
  validateNewPasswordInput,
} from '../auth-scope';

describe('auth-scope core', () => {
  it('buildAuthScope trả về guest khi userId rỗng hoặc null/undefined và user:<id> khi hợp lệ', () => {
    expect(buildAuthScope(null)).toBe(AUTH_CONSTANTS.GUEST_SCOPE);
    expect(buildAuthScope(undefined)).toBe(AUTH_CONSTANTS.GUEST_SCOPE);
    expect(buildAuthScope('')).toBe(AUTH_CONSTANTS.GUEST_SCOPE);
    expect(buildAuthScope('   ')).toBe(AUTH_CONSTANTS.GUEST_SCOPE);
    expect(buildAuthScope('usr-123')).toBe('user:usr-123');
    expect(buildAuthScope('  usr-456  ')).toBe('user:usr-456');
  });

  it('resolveScopedStorageKey giữ nguyên khóa gốc cho guest và tách khóa riêng cho user:<id>', () => {
    expect(resolveScopedStorageKey('guest')).toBe(STORAGE_KEYS.APP_STATE_V1);
    expect(resolveScopedStorageKey('user:usr-123')).toBe(`${STORAGE_KEYS.APP_STATE_V1}:user:usr-123`);
  });

  it('validateEmailPasswordInput kiểm tra email hợp lệ, chuẩn hóa lowercase và độ dài mật khẩu khi đăng ký', () => {
    expect(validateEmailPasswordInput('  User@Example.COM ', 'secret123', 'signin')).toEqual({
      ok: true,
      email: 'user@example.com',
      password: 'secret123',
    });

    const badEmail = validateEmailPasswordInput('not-an-email', 'secret123', 'signin');
    expect(badEmail.ok).toBe(false);

    const emptyPassword = validateEmailPasswordInput('a@b.com', '', 'signin');
    expect(emptyPassword.ok).toBe(false);

    const shortSignup = validateEmailPasswordInput('a@b.com', '12345', 'signup');
    expect(shortSignup.ok).toBe(false);

    const validSignup = validateEmailPasswordInput('a@b.com', '123456', 'signup');
    expect(validSignup.ok).toBe(true);
  });

  it('mapAuthErrorMessage chuyển lỗi Supabase phổ biến sang tiếng Việt dễ hiểu', () => {
    expect(mapAuthErrorMessage('Invalid login credentials')).toMatch(/Email hoặc mật khẩu/i);
    expect(mapAuthErrorMessage('Email not confirmed')).toMatch(/xác nhận email/i);
    expect(mapAuthErrorMessage('User already registered')).toBe(
      AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE,
    );
    expect(mapAuthErrorMessage('Email rate limit exceeded')).toMatch(/quá nhiều lần/i);
    expect(mapAuthErrorMessage('Failed to fetch')).toMatch(/kết nối mạng/i);
    expect(mapAuthErrorMessage('')).toMatch(/Không thể xác thực/i);
    expect(mapAuthErrorMessage('Error sending confirmation mail')).toMatch(/chưa thể gửi email xác nhận/i);
    expect(mapAuthErrorMessage('Email address "a@b.c" is invalid')).toMatch(/Email không hợp lệ/i);
    expect(mapAuthErrorMessage('Signups not allowed for this instance')).toMatch(/tạm đóng/i);
    expect(mapAuthErrorMessage('Password should be at least 6 characters')).toMatch(/tối thiểu 6 ký tự/i);
    expect(mapAuthErrorMessage('A user with this email address has already been registered')).toBe(
      AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE,
    );
    expect(mapAuthErrorMessage('otp_expired')).toBe(AUTH_CONSTANTS.CONFIRMATION_LINK_EXPIRED_MESSAGE);
  });

  it('validateEmailInput và parseAuthCallbackError xử lý đúng email và lỗi trên URL callback', () => {
    expect(validateEmailInput('  Test@Example.COM ')).toEqual({
      ok: true,
      email: 'test@example.com',
    });
    expect(validateEmailInput('bad').ok).toBe(false);

    expect(parseAuthCallbackError('', '')).toBeNull();
    expect(
      parseAuthCallbackError('?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid', ''),
    ).toBe(AUTH_CONSTANTS.CONFIRMATION_LINK_EXPIRED_MESSAGE);
    expect(
      parseAuthCallbackError('', '#error=access_denied&error_description=Access+denied'),
    ).toMatch(/Không thể hoàn tất xác nhận/i);
  });

  it('hasPasswordLogin và validateNewPasswordInput kiểm tra phương thức đăng nhập và mật khẩu mới', () => {
    expect(hasPasswordLogin(null)).toBe(false);
    expect(hasPasswordLogin({ id: '1', email: 'a@b.com', provider: 'google', providers: ['google'] })).toBe(false);
    expect(hasPasswordLogin({ id: '1', email: 'a@b.com', provider: 'google', providers: ['google', 'email'] })).toBe(true);
    expect(hasPasswordLogin({ id: '1', email: 'a@b.com', provider: 'email' })).toBe(true);

    expect(validateNewPasswordInput('', '123456').ok).toBe(false);
    expect(validateNewPasswordInput('12345', '12345').ok).toBe(false);
    expect(validateNewPasswordInput('123456', '654321')).toEqual({
      ok: false,
      error: AUTH_CONSTANTS.PASSWORD_MISMATCH_MESSAGE,
    });
    expect(validateNewPasswordInput('secret123', 'secret123')).toEqual({
      ok: true,
      password: 'secret123',
    });

    expect(isPasswordRecoveryCallback('', '#access_token=abc&type=recovery')).toBe(true);
    expect(isPasswordRecoveryCallback('?code=123&type=recovery', '')).toBe(true);
    expect(isPasswordRecoveryCallback('', '#access_token=abc')).toBe(false);
  });
});
