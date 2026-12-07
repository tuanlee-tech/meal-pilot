import { describe, expect, it } from 'vitest';
import { AUTH_CONSTANTS, STORAGE_KEYS } from '../../config/constants';
import {
  buildAuthScope,
  mapAuthErrorMessage,
  resolveScopedStorageKey,
  validateEmailPasswordInput,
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
    expect(mapAuthErrorMessage('User already registered')).toMatch(/đã được đăng ký/i);
    expect(mapAuthErrorMessage('Email rate limit exceeded')).toMatch(/quá nhiều lần/i);
    expect(mapAuthErrorMessage('Failed to fetch')).toMatch(/kết nối mạng/i);
    expect(mapAuthErrorMessage('')).toMatch(/Không thể xác thực/i);
  });
});
