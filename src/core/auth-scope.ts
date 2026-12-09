import { AUTH_CONSTANTS, STORAGE_KEYS } from '../config/constants';

export type AuthScope = typeof AUTH_CONSTANTS.GUEST_SCOPE | `${typeof AUTH_CONSTANTS.USER_SCOPE_PREFIX}${string}`;

export type AuthProvider = 'google' | 'email';

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  provider?: AuthProvider;
  providers?: AuthProvider[];
}

export type AuthResult =
  | {
      ok: true;
      user: AuthUser | null;
      needsEmailConfirmation?: boolean;
      message?: string;
    }
  | {
      ok: false;
      error: string;
      needsEmailConfirmation?: boolean;
      alreadyRegistered?: boolean;
    };

export interface AuthAdapter {
  isConfigured: () => boolean;
  getSession: () => Promise<AuthUser | null>;
  onAuthStateChange: (listener: (user: AuthUser | null) => void) => () => void;
  onPasswordRecovery?: (listener: () => void) => () => void;
  signInWithGoogle: (redirectTo?: string) => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string, redirectTo?: string) => Promise<AuthResult>;
  resendSignupConfirmation?: (email: string, redirectTo?: string) => Promise<AuthResult>;
  sendPasswordResetEmail?: (email: string, redirectTo?: string) => Promise<AuthResult>;
  updatePassword?: (newPassword: string) => Promise<AuthResult>;
  consumeAuthCallbackError?: () => string | null;
  signOut: () => Promise<AuthResult>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildAuthScope(userId: string | null | undefined): AuthScope {
  const trimmed = typeof userId === 'string' ? userId.trim() : '';
  if (!trimmed) {
    return AUTH_CONSTANTS.GUEST_SCOPE;
  }
  return `${AUTH_CONSTANTS.USER_SCOPE_PREFIX}${trimmed}`;
}

export function resolveScopedStorageKey(scope: AuthScope): string {
  if (scope === AUTH_CONSTANTS.GUEST_SCOPE) {
    return STORAGE_KEYS.APP_STATE_V1;
  }
  return `${STORAGE_KEYS.APP_STATE_V1}:${scope}`;
}

export function hasPasswordLogin(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.providers?.includes('email') || user?.provider === 'email');
}

export function validateNewPasswordInput(
  password: string,
  confirmPassword: string,
): { ok: true; password: string } | { ok: false; error: string } {
  if (!password) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu mới.' };
  }
  if (password.length < AUTH_CONSTANTS.MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Mật khẩu cần tối thiểu ${AUTH_CONSTANTS.MIN_PASSWORD_LENGTH} ký tự.`,
    };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: AUTH_CONSTANTS.PASSWORD_MISMATCH_MESSAGE };
  }
  return { ok: true, password };
}

export function validateEmailInput(
  rawEmail: string,
): { ok: true; email: string } | { ok: false; error: string } {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: 'Email không hợp lệ. Vui lòng kiểm tra lại.' };
  }
  return { ok: true, email };
}

export function validateEmailPasswordInput(
  rawEmail: string,
  password: string,
  mode: 'signin' | 'signup',
): { ok: true; email: string; password: string } | { ok: false; error: string } {
  const emailValidation = validateEmailInput(rawEmail);
  if (!emailValidation.ok) {
    return emailValidation;
  }
  if (!password) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
  }
  if (mode === 'signup' && password.length < AUTH_CONSTANTS.MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Mật khẩu cần tối thiểu ${AUTH_CONSTANTS.MIN_PASSWORD_LENGTH} ký tự.`,
    };
  }
  return { ok: true, email: emailValidation.email, password };
}

export function mapAuthErrorMessage(rawMessage: string | undefined | null): string {
  const message = (rawMessage ?? '').trim();
  if (!message) {
    return 'Không thể xác thực tài khoản. Vui lòng thử lại.';
  }
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu chưa đúng.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Vui lòng mở hộp thư để xác nhận email trước khi đăng nhập.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered') ||
    lower.includes('email_exists')
  ) {
    return AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE;
  }
  if (
    lower.includes('otp_expired') ||
    lower.includes('link is invalid or has expired') ||
    lower.includes('token has expired')
  ) {
    return AUTH_CONSTANTS.CONFIRMATION_LINK_EXPIRED_MESSAGE;
  }
  if (
    lower.includes('error sending confirmation') ||
    lower.includes('sending confirmation mail') ||
    lower.includes('email provider')
  ) {
    return 'Hệ thống tạm thời chưa thể gửi email xác nhận. Vui lòng thử lại sau ít phút hoặc tiếp tục với Google.';
  }
  if (
    lower.includes('email_address_invalid') ||
    lower.includes('invalid email') ||
    (lower.includes('email address') && lower.includes('invalid'))
  ) {
    return 'Email không hợp lệ. Vui lòng kiểm tra lại.';
  }
  if (
    lower.includes('password should be at least') ||
    lower.includes('weak_password') ||
    lower.includes('weak password')
  ) {
    return `Mật khẩu cần tối thiểu ${AUTH_CONSTANTS.MIN_PASSWORD_LENGTH} ký tự.`;
  }
  if (
    lower.includes('signup_disabled') ||
    lower.includes('signups not allowed') ||
    lower.includes('signup is disabled')
  ) {
    return 'Tính năng đăng ký tài khoản hiện đang tạm đóng. Vui lòng thử lại sau.';
  }
  if (
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('for security purposes, you can only request this after')
  ) {
    return 'Thao tác quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
  }
  if (lower.includes('access_denied') || lower.includes('access denied')) {
    return 'Không thể hoàn tất xác nhận tài khoản. Vui lòng thử lại.';
  }
  if (
    lower.includes('same_password') ||
    lower.includes('different from the old password')
  ) {
    return 'Mật khẩu mới cần khác với mật khẩu hiện tại.';
  }
  if (lower.includes('reauthentication') || lower.includes('nonce')) {
    return 'Vui lòng đăng nhập lại trước khi đổi mật khẩu.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('load failed')
  ) {
    return 'Không có kết nối mạng. Bạn vẫn có thể dùng Chế độ Khách offline.';
  }
  return message;
}

export function parseAuthCallbackError(search: string, hash: string): string | null {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);

  const errorCode =
    searchParams.get('error_code') || hashParams.get('error_code') || '';
  const errorDescription =
    searchParams.get('error_description') || hashParams.get('error_description') || '';
  const error = searchParams.get('error') || hashParams.get('error') || '';

  if (!errorCode && !errorDescription && !error) {
    return null;
  }

  if (errorCode.toLowerCase() === 'otp_expired') {
    return mapAuthErrorMessage(errorCode);
  }

  return mapAuthErrorMessage(errorDescription || errorCode || error);
}

export function isPasswordRecoveryCallback(search: string, hash: string): boolean {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  return searchParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery';
}
