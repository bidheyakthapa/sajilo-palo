/**
 * After a press without a good answer, says who is at the desk as soon as that is someone new.
 * It never says that the button worked. The patient may also have left the line on their phone.
 * `before` is the patient when it was pressed, and `now` the one on the screen. Both may be null.
 * Returns null while it is still the same patient, because then nobody can know.
 */
export function describeLostAnswer(before, now) {
  if (before?.stopId === now?.stopId) return null;
  if (!before) return `${now.code} is at your desk now.`;
  const next = now ? `This is ${now.code} now.` : 'Nobody is called now.';
  return `${before.code} is not at your desk any more. ${next}`;
}
