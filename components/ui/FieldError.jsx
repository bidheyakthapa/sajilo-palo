/**
 * The message under a wrong input. `id` links it to the input for screen readers.
 * A refused form goes to the first of these, see lib/api/firstWrongField.js.
 */
export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} data-field-error role="alert" className="mt-1.5 text-label font-medium text-danger">
      {children}
    </p>
  );
}
