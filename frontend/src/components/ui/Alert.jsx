const VARIANT_CLASSES = {
  error: 'border-rose-300 bg-rose-50/90 text-rose-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl',
  success: 'border-emerald-300 bg-emerald-50/90 text-emerald-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl',
};

export default function Alert({ variant = 'error', children, className = '' }) {
  const role = variant === 'error' ? 'alert' : 'status';
  const style = VARIANT_CLASSES[variant] || VARIANT_CLASSES.error;

  return (
    <div role={role} className={`rounded-2xl border px-4 py-3 text-sm font-medium ${style} ${className}`.trim()}>
      {children}
    </div>
  );
}
