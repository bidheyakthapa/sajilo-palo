/**
 * What someone typed, or the browser filled in, before the page's script ran. The script does not
 * know these words yet, and would replace them with its own values. Returns them by field name.
 */
export function findTypedEarly(form, values) {
  const typed = {};
  for (const field of form?.querySelectorAll('input[name], textarea[name]') ?? []) {
    const { name, value } = field;
    if (typeof values[name] === 'string' && value !== values[name]) typed[name] = value;
  }
  return typed;
}
