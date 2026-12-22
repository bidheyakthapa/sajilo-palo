import { Button } from '@/components/ui/Button';

/** Shown while a screen waits for its first data. */
export function Loading({ children = 'Loading' }) {
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-10 text-muted">
      <span
        aria-hidden="true"
        className="size-6 rounded-full border-3 border-line border-t-brand motion-safe:animate-spin"
      />
      {children}
    </p>
  );
}

/** Shown when loading worked but there is nothing to list. */
export function EmptyState({ title, children }) {
  return (
    <div className="py-10 text-center">
      <p className="text-subtitle font-bold">{title}</p>
      {children && <div className="mt-1 text-muted">{children}</div>}
    </div>
  );
}

/** Shown when loading failed. `message` comes from the error, `onRetry` loads again. */
export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="mx-auto max-w-sm py-10 text-center">
      <p className="mb-5 font-medium text-danger">{message}</p>
      {onRetry && (
        <Button look="soft" size="medium" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
