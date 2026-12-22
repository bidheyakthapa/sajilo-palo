const KEY = 'choice-before-scan';
const KEEP_FOR = 15 * 60 * 1000;

/*
 * The phone's camera opens the link in a new tab, which knows nothing about the first one.
 * So the person and the department are kept in the browser for a few minutes.
 */

export function saveChoice({ person, clinic }) {
  const choice = { patientId: person.id, clinic, savedAt: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(choice));
}

/** What was chosen before the scan, as { person, clinic }, or null. */
export function readChoice(people) {
  const choice = JSON.parse(localStorage.getItem(KEY));
  if (!choice || Date.now() - choice.savedAt > KEEP_FOR) return null;

  const person = people.find(({ id }) => id === choice.patientId);
  return person ? { person, clinic: choice.clinic } : null;
}

export function forgetChoice() {
  localStorage.removeItem(KEY);
}
