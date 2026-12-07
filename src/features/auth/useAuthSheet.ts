import { useEffect, useState } from 'react';
import { validateEmailPasswordInput } from '../../core/auth-scope';
import { useAppStore } from '../../store/useAppStore';

export type AuthSheetMode = 'signin' | 'signup';

export function useAuthSheet(opened: boolean, onSuccessClose: () => void) {
  const authConfigured = useAppStore((s) => s.authConfigured);
  const authBusy = useAppStore((s) => s.authBusy);
  const signInWithGoogle = useAppStore((s) => s.signInWithGoogle);
  const signInWithEmail = useAppStore((s) => s.signInWithEmail);
  const signUpWithEmail = useAppStore((s) => s.signUpWithEmail);

  const [mode, setMode] = useState<AuthSheetMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (opened) {
      setErrorMessage(null);
      setInfoMessage(null);
    }
  }, [opened]);

  const handleModeChange = (nextMode: AuthSheetMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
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
      return;
    }

    if (res.user) {
      setPassword('');
      onSuccessClose();
      return;
    }

    if (res.message) {
      setInfoMessage(res.message);
    }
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
    authConfigured,
    authBusy,
    submitGoogle,
    submitEmail,
  };
}
