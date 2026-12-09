import { useEffect, useState } from 'react';
import { hasPasswordLogin, validateNewPasswordInput } from '../../core/auth-scope';
import { useAppStore } from '../../store/useAppStore';

export function usePasswordSheet(opened: boolean, onSuccessClose: () => void) {
  const authUser = useAppStore((s) => s.authUser);
  const authBusy = useAppStore((s) => s.authBusy);
  const passwordRecoveryPending = useAppStore((s) => s.passwordRecoveryPending);
  const updatePassword = useAppStore((s) => s.updatePassword);
  const clearPasswordRecovery = useAppStore((s) => s.clearPasswordRecovery);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasPassword = hasPasswordLogin(authUser);

  useEffect(() => {
    if (opened) {
      setErrorMessage(null);
    } else {
      setNewPassword('');
      setConfirmPassword('');
      setErrorMessage(null);
    }
  }, [opened]);

  const submitPassword = async () => {
    setErrorMessage(null);
    const validated = validateNewPasswordInput(newPassword, confirmPassword);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }
    const res = await updatePassword(validated.password);
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    clearPasswordRecovery();
    onSuccessClose();
  };

  return {
    authUser,
    authBusy,
    hasPassword,
    isRecovery: passwordRecoveryPending,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    errorMessage,
    submitPassword,
  };
}
