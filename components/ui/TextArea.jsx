import { useId } from 'react';
import { FieldError } from '@/components/ui/FieldError';

/** A box for several lines of text, with its label and error. Other props go to the box. */
export function TextArea({ label, error, rows = 3, ...boxProps }) {
  const id = useId();
  const errorId = `${id}-error`;
  const edge = error ? 'border-danger' : 'border-field-edge';

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label font-semibold">
        {label}
      </label>
      <textarea
        {...boxProps}
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`block w-full rounded-md border bg-white px-3.5 pt-2.5 pb-1.5 font-medium placeholder:text-muted ${edge}`}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
