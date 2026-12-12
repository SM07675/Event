import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export default function ModalDialog({
  titleId,
  isBusy = false,
  initialFocusRef,
  onClose,
  maxWidthClass = 'max-w-md',
  children,
}) {
  const dialogRef = useRef(null);
  const busyRef = useRef(isBusy);
  busyRef.current = isBusy;

  useEffect(() => {
    const previousFocus = document.activeElement;
    initialFocusRef?.current?.focus();

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape' && !busyRef.current) {
        onClose();
        return;
      }

      if (keyEvent.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusables = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
      );
      if (focusables.length === 0) {
        keyEvent.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (!dialogRef.current.contains(active)) {
        keyEvent.preventDefault();
        (keyEvent.shiftKey ? last : first).focus();
      } else if (keyEvent.shiftKey && active === first) {
        keyEvent.preventDefault();
        last.focus();
      } else if (!keyEvent.shiftKey && active === last) {
        keyEvent.preventDefault();
        first.focus();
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md transition-opacity"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-3xl border border-white/80 bg-white/95 p-6 shadow-2xl shadow-slate-900/15 ring-1 ring-slate-200/70 backdrop-blur-2xl sm:p-7`}
      >
        {children}
      </div>
    </div>
  );
}
