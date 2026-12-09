import { useEffect, useState } from 'react';
import { AUTH_CONSTANTS } from '../../config/constants';
import { validateEmailInput, validateEmailPasswordInput } from '../../core/auth-scope';
import { useAppStore } from '../../store/useAppStore';

export type AuthSheetMode = 'signin' | 'signup' | 'reset';

export function useAuthSheet(opened: boolean, onSuccessClose: () => void) {
  const authConfigured = useAppStore((s) => s.authConfigured);
  const authBusy = useAppStore((s) => s.authBusy);
  const signInWithGoogle = useAppStore((s) => s.signInWithGoogle);
  const signInWithEmail = useAppStore((s) => s.signInWithEmail);
  const signUpWithEmail = useAppStore((s) => s.signUpWithEmail);
  const resendSignupConfirmation = useAppStore((s) => s.resendSignupConfirmation);
  const sendPasswordResetEmail = useAppStore((s) => s.sendPasswordResetEmail);

  const [mode, setMode] = useState<AuthSheetMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [duplicateEmailDetected, setDuplicateEmailDetected] = useState<string | null>(null);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [resetCooldownSeconds, setResetCooldownSeconds] = useState(0);

  useEffect(() => {
    if (opened) {
      setErrorMessage(null);
      setInfoMessage(null);
    } else {
      setPendingConfirmationEmail(null);
      setDuplicateEmailDetected(null);
      setResendCooldownSeconds(0);
      setResetCooldownSeconds(0);
    }
  }, [opened]);

  useEffect(() => {
    if (resendCooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldownSeconds]);

  useEffect(() => {
    if (resetCooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setResetCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resetCooldownSeconds]);

  const handleModeChange = (nextMode: AuthSheetMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
    setDuplicateEmailDetected(null);
  };

  const submitGoogle = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setErrorMessage(res.error);
    }
  };

  const submitEmail = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setDuplicateEmailDetected(null);

    if (mode === 'reset') {
      await sendPasswordReset();
      return;
    }

    const validated = validateEmailPasswordInput(email, password, mode);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }

    const res =
      mode === 'signin'
        ? await signInWithEmail(validated.email, validated.password)
        : await signUpWithEmail(validated.email, validated.password);

    if (!res.ok) {
      setErrorMessage(res.error);
      if (res.needsEmailConfirmation) {
        setPendingConfirmationEmail(validated.email);
      }
      if (res.alreadyRegistered) {
        setDuplicateEmailDetected(validated.email);
      }
      return;
    }

    if (res.user) {
      setPassword('');
      setPendingConfirmationEmail(null);
      setResendCooldownSeconds(0);
      onSuccessClose();
      return;
    }

    if (res.needsEmailConfirmation) {
      setPassword('');
      setPendingConfirmationEmail(validated.email);
      setResendCooldownSeconds(AUTH_CONSTANTS.RESEND_CONFIRMATION_COOLDOWN_SECONDS);
    }
    if (res.message) {
      setInfoMessage(res.message);
    } else if (res.needsEmailConfirmation) {
      setInfoMessage(AUTH_CONSTANTS.EMAIL_CONFIRMATION_SENT_MESSAGE);
    }
  };

  const resendConfirmation = async () => {
    const targetEmail = (pendingConfirmationEmail ?? email).trim().toLowerCase();
    if (!targetEmail || resendCooldownSeconds > 0) return;
    setErrorMessage(null);
    setInfoMessage(null);
    const res = await resendSignupConfirmation(targetEmail);
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }
    setPendingConfirmationEmail(targetEmail);
    setInfoMessage(res.message ?? AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE);
    setResendCooldownSeconds(AUTH_CONSTANTS.RESEND_CONFIRMATION_COOLDOWN_SECONDS);
  };

  const sendPasswordReset = async (overrideEmail?: string) => {
    const rawTarget = overrideEmail ?? email;
    const validated = validateEmailInput(rawTarget);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }
    if (resetCooldownSeconds > 0) return;
    setErrorMessage(null);
    setInfoMessage(null);
    const res = await sendPasswordResetEmail(validated.email);
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }
    setDuplicateEmailDetected(null);
    setInfoMessage(res.message ?? AUTH_CONSTANTS.PASSWORD_RESET_SENT_MESSAGE);
    setResetCooldownSeconds(AUTH_CONSTANTS.PASSWORD_RESET_COOLDOWN_SECONDS);
  };

  const openResetMode = () => {
    setMode('reset');
    setErrorMessage(null);
    setInfoMessage(null);
    setDuplicateEmailDetected(null);
  };

  const triggerResetForDuplicateEmail = async () => {
    const target = duplicateEmailDetected ?? email;
    setMode('reset');
    setEmail(target);
    setDuplicateEmailDetected(null);
    await sendPasswordReset(target);
  };

  const switchToSignIn = () => {
    setMode('signin');
    setErrorMessage(null);
    setInfoMessage(null);
    setDuplicateEmailDetected(null);
  };

  return {
    mode,
    setMode: handleModeChange,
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
    sendPasswordReset,
    openResetMode,
    triggerResetForDuplicateEmail,
    switchToSignIn,
  };
}
