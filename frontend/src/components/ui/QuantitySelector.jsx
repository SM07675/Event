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
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/85 bg-white/75 text-base font-bold text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_rgba(14,116,144,0.1)] transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:cursor-not-allowed disabled:opacity-45"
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
          className={`${inputClassName(hasError)} h-11 text-center font-bold`}
        />
        <button
          type="button"
          onClick={() => onAdjust(1)}
          disabled={disabled || numericValue >= max}
          aria-label="Increase count"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/85 bg-white/75 text-base font-bold text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_rgba(14,116,144,0.1)] transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:cursor-not-allowed disabled:opacity-45"
        >
          +
        </button>
      </div>
    </FormField>
  );
}
