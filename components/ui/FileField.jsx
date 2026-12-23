import { useId } from 'react';
import { FieldError } from '@/components/ui/FieldError';

/** Chooses one file. `onChange` receives the file, or null when it is taken away again. */
export function FileField({ label, accept, error, onChange }) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept={accept}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.files[0] ?? null)}
        className="block w-full cursor-pointer text-label text-muted file:mr-3 file:min-h-12 file:cursor-pointer file:rounded-md file:border-0 file:bg-brand-soft file:px-4 file:pt-1.5 file:font-sans file:font-semibold file:text-brand-dark"
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
