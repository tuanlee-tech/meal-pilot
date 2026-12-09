import { AUTH_CONSTANTS, STORAGE_KEYS } from '../config/constants';

export type AuthScope = typeof AUTH_CONSTANTS.GUEST_SCOPE | `${typeof AUTH_CONSTANTS.USER_SCOPE_PREFIX}${string}`;

export type AuthProvider = 'google' | 'email';

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  provider?: AuthProvider;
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
    };

export interface AuthAdapter {
  isConfigured: () => boolean;
  getSession: () => Promise<AuthUser | null>;
  onAuthStateChange: (listener: (user: AuthUser | null) => void) => () => void;
  signInWithGoogle: (redirectTo?: string) => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthResult>;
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

export function validateEmailPasswordInput(
  rawEmail: string,
  password: string,
  mode: 'signin' | 'signup',
): { ok: true; email: string; password: string } | { ok: false; error: string } {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: 'Email không hợp lệ. Vui lòng kiểm tra lại.' };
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
  return { ok: true, email, password };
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
  if (lower.includes('user already registered')) {
    return 'Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Thao tác quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Không có kết nối mạng. Bạn vẫn có thể dùng Chế độ Khách offline.';
  }
  return message;
}
