import { useId } from 'react';
import { FieldError } from '@/components/ui/FieldError';

const LOOKS = {
  heading: { label: 'text-large font-bold', input: 'text-entry font-semibold tracking-[1px]' },
  plain: { label: 'text-body font-medium', input: 'text-name font-semibold' },
  code: { label: 'text-body font-medium', input: 'text-welcome font-bold tracking-[14px]' },
};

/** A big input with one line under it, for a screen that asks for a single number. */
export function EntryField({ label, look = 'plain', error, ...inputProps }) {
  const id = useId();
  const errorId = `${id}-error`;
  const edge = error ? 'border-danger' : 'border-ink';

  return (
    <div>
      <label htmlFor={id} className={`block leading-tight ${LOOKS[look].label}`}>
        {label}
      </label>
      <input
        {...inputProps}
        id={id}
        inputMode="numeric"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`h-18 w-full border-b-3 bg-transparent pt-1.5 placeholder:text-muted ${edge} ${LOOKS[look].input}`}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
