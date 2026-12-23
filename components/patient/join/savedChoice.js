const KEY = 'choice-before-scan';
const KEEP_FOR = 15 * 60 * 1000;

/*
 * The phone's camera opens the link in a new tab, which knows nothing about the first one.
 * So the person and the department are kept in the browser for a few minutes.
 */

export function saveChoice({ person, ...rest }) {
  const choice = { ...rest, patientId: person.id, savedAt: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(choice));
}

/** What was chosen before the scan, as { person, clinic, acceptsOtherDoctor }, or null. */
export function readChoice(people) {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (!saved || Date.now() - saved.savedAt > KEEP_FOR) return null;

  const { patientId, clinic, acceptsOtherDoctor } = saved;
  const person = people.find(({ id }) => id === patientId);
  return person ? { person, clinic, acceptsOtherDoctor } : null;
}

export function forgetChoice() {
  localStorage.removeItem(KEY);
}
