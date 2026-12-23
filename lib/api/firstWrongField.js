/**
 * The first field on the page that has a message, or null. It is an input, or the whole group
 * when there is no single input, such as the chips for the sex or the working days.
 */
export function findFirstWrongField(form) {
  const message = form?.querySelector('[data-field-error]');
  if (!message) return null;
  // A message belongs to whatever says that it is described by it. Without that, to its group.
  const field = message.id && form.querySelector(`[aria-describedby="${message.id}"]`);
  return field || message.parentElement;
}

/** Shows a field and gives it the keyboard focus. */
export function goToField(field) {
  // A group cannot have the focus by itself. One of its chips could, but then the next Enter
  // would choose that chip.
  if (!field.matches('input, select, textarea')) field.tabIndex = -1;
  field.focus({ preventScroll: true });
  if (!isWellInView(field)) field.scrollIntoView({ block: 'center' });
}

// Leaves room for the message under the field, and for a bar at the bottom of the page.
const ROOM_AROUND = 100;

function isWellInView(field) {
  const { top, bottom } = field.getBoundingClientRect();
  return top >= ROOM_AROUND && bottom <= window.innerHeight - ROOM_AROUND;
}
