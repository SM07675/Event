export function inputClassName(hasError, extraPadding = '') {
  return `block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500 min-h-11 transition focus:outline-none focus:ring-2 ${extraPadding} ${
    hasError
      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
  }`.trim();
}

export default function FormField({ label, htmlFor, error, errorId, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
