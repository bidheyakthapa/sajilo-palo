/**
 * Shown above old data while a refresh fails. It goes away by itself. `error` comes from
 * useLiveData. If the server did answer, its own message says what is wrong.
 */
export function ConnectionNotice({ error }) {
  if (!error) return null;
  const isUnreachable = error.code === 'no_connection';
  return (
    <p role="alert" className="bg-ink px-6 pt-2.5 pb-1.5 text-center text-small text-white">
      {isUnreachable ? 'Cannot reach the hospital. Trying again.' : error.message}
    </p>
  );
}
