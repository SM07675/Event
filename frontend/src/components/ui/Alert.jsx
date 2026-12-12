const VARIANT_CLASSES = {
  error: 'border-rose-200/90 bg-rose-50/90 text-rose-900 shadow-xs backdrop-blur-sm',
  success: 'border-emerald-200/90 bg-emerald-50/90 text-emerald-900 shadow-xs backdrop-blur-sm',
};

export default function Alert({ variant = 'error', children, className = '' }) {
  const role = variant === 'error' ? 'alert' : 'status';
  const style = VARIANT_CLASSES[variant] || VARIANT_CLASSES.error;

  return (
    <div role={role} className={`rounded-xl border px-4 py-3 text-sm font-medium ${style} ${className}`.trim()}>
      {children}
    </div>
  );
}
