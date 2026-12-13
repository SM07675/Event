export function inputClassName(hasError, extraPadding = '') {
  return `block w-full rounded-2xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 min-h-11 transition focus:outline-none focus:ring-2 ${extraPadding} ${
    hasError
      ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-200'
      : 'border-sky-900/15 focus:border-sky-600 focus:ring-sky-300/60'
  }`.trim();
}

export default function FormField({ label, htmlFor, error, errorId, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-bold uppercase tracking-wider text-slate-700">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs text-slate-600">{hint}</p>}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
