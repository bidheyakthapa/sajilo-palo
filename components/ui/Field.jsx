import { useId } from 'react';
import { FieldError } from '@/components/ui/FieldError';

/** A text input with its label and error. Other props, such as `type`, go to the input. */
export function Field({ label, error, ...inputProps }) {
  const id = useId();
  const errorId = `${id}-error`;
  const edge = error ? 'border-danger' : 'border-field-edge';

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label font-semibold">
        {label}
      </label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`h-13.5 w-full rounded-md border bg-white px-3.5 pt-1 font-medium placeholder:text-muted ${edge}`}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
