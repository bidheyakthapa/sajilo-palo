import { ApiError } from '@/lib/api/ApiError';

/**
 * Checks what a person typed with a zod schema, and returns the cleaned values.
 * The page and the server both call this, so a mistake gives the same message in both places.
 */
export function checkInput(schema, values) {
  const checked = schema.safeParse(values);
  if (checked.success) return checked.data;

  const { issues } = checked.error;
  throw new ApiError(400, 'invalid_input', issues[0].message, messagesByField(issues));
}

/**
 * Keeps the first message for each field, because one is enough to fix it.
 * Returns undefined when the problem is with the form as a whole and not with one field.
 */
function messagesByField(issues) {
  const messages = {};
  for (const issue of issues) {
    const field = issue.path.join('.');
    if (field) messages[field] ??= issue.message;
  }
  return Object.keys(messages).length > 0 ? messages : undefined;
}
