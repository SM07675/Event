const VARIANT_CLASSES = {
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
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
