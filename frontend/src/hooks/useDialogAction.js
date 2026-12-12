import { useCallback, useRef, useState } from 'react';

export function useDialogAction({ defaultErrorMessage, onUnauthorized, onError }) {
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const clearError = useCallback(() => {
    setErrorMessage('');
  }, []);

  const runAction = useCallback(
    async (actionFn) => {
      if (submittingRef.current) {
        return { ok: false, blocked: true };
      }

      submittingRef.current = true;
      setIsSubmitting(true);
      setErrorMessage('');

      try {
        await actionFn();
        return { ok: true, blocked: false };
      } catch (apiError) {
        if (apiError?.status === 401) {
          onUnauthorized?.();
          return { ok: false, blocked: false, unauthorized: true };
        }
        onError?.(apiError);
        setErrorMessage(apiError?.message || defaultErrorMessage);
        return { ok: false, blocked: false };
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [defaultErrorMessage, onError, onUnauthorized],
  );

  return {
    errorMessage,
    setErrorMessage,
    clearError,
    isSubmitting,
    runAction,
  };
}
