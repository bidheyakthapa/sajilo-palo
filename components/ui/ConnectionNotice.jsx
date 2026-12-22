/** Shown above old data while the server cannot be reached. It goes away by itself. */
export function ConnectionNotice({ error }) {
  if (!error) return null;
  return (
    <p role="alert" className="bg-ink px-6 pt-2.5 pb-1.5 text-center text-small text-white">
      Cannot reach the hospital. Trying again.
    </p>
  );
}
