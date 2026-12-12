import { useEffect, useRef } from 'react';

export default function ModalDialog({
  titleId,
  isBusy = false,
  initialFocusRef,
  onClose,
  maxWidthClass = 'max-w-md',
  children,
}) {
  const busyRef = useRef(isBusy);
  busyRef.current = isBusy;

  useEffect(() => {
    const previousFocus = document.activeElement;
    initialFocusRef?.current?.focus();

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape' && !busyRef.current) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function' && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [initialFocusRef, onClose]);

  const handleBackdropClick = (clickEvent) => {
    if (clickEvent.target === clickEvent.currentTarget && !busyRef.current) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm transition-opacity"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7`}
      >
        {children}
      </div>
    </div>
  );
}
