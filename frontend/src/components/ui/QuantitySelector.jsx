import FormField, { inputClassName } from './FormField.jsx';

export default function QuantitySelector({
  id,
  label,
  value,
  numericValue,
  max,
  disabled,
  hasError,
  errorId,
  inputRef,
  onChange,
  onAdjust,
}) {
  return (
    <FormField label={label} htmlFor={id}>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onAdjust(-1)}
          disabled={disabled || numericValue <= 1}
          aria-label="Decrease count"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          -
        </button>
        <input
          ref={inputRef}
          id={id}
          name="tickets"
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={hasError ? 'true' : undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={`${inputClassName(hasError)} h-11 text-center font-semibold`}
        />
        <button
          type="button"
          onClick={() => onAdjust(1)}
          disabled={disabled || numericValue >= max}
          aria-label="Increase count"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          +
        </button>
      </div>
    </FormField>
  );
}
