import { useId } from 'react';
import { FieldError } from '@/components/ui/FieldError';

/**
 * A list to choose one answer from, with its label and error. `options` is a list of
 * { value, label }. With `compact`, it is lower and only a screen reader says the label. Other
 * props go to the select element.
 */
export function Select({ label, options, error, compact, ...selectProps }) {
  const id = useId();
  const errorId = `${id}-error`;
  const edge = error ? 'border-danger' : 'border-field-edge';

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={compact ? 'sr-only' : 'mb-1.5 block text-label font-semibold'}>
        {label}
      </label>
      <select
        {...selectProps}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${compact ? 'h-12' : 'h-13.5'} w-full rounded-md border bg-white px-3 pt-1 font-medium ${edge}`}
      >
        {options.map(({ value, label: text }) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
