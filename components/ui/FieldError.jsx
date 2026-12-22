/** The message under a wrong input. `id` links it to the input for screen readers. */
export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-label font-medium text-danger">
      {children}
    </p>
  );
}
