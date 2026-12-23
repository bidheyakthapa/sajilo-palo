/**
 * After a lost answer, the patient on the screen shows whether the button worked: every button
 * that ends with someone new has done its work when someone new is there.
 * `before` is the patient when it was pressed, and `now` the one on the screen. Both may be null.
 * Returns null while it is still the same patient, because then nobody can know.
 */
export function describeLostAnswer(before, now) {
  if (before?.stopId === now?.stopId) return null;
  if (!before) return `It worked. ${now.code} is called.`;
  return `It worked for ${before.code}. ${now ? `This is ${now.code} now.` : 'Nobody is called now.'}`;
}
