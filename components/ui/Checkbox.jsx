import { useId } from 'react';
import { FieldError } from '@/components/ui/FieldError';

/** One thing to tick, with its text beside it and its error under it. */
export function Checkbox({ checked, onChange, error, children }) {
  const errorId = useId();

  return (
    <div>
      <label className="flex min-h-12 items-center gap-3 text-small">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="size-6.5 shrink-0 accent-ink"
        />
        <span className="pt-1">{children}</span>
      </label>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
