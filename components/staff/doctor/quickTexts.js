/** Ready texts for the patient, so that a doctor can tap instead of type. */
export const QUICK_TEXTS = [
  {
    label: 'Viral fever',
    text: 'Viral fever. Rest at home and drink plenty of water. Come back sooner if the fever lasts more than 3 days.',
  },
  { label: 'Gastritis', text: 'Gastritis. Eat on time and avoid spicy food.' },
  {
    label: 'Blood pressure',
    text: 'Your blood pressure is high. Eat less salt and take the medicine every day.',
  },
  {
    label: 'Needs a test',
    text: 'We need a test to find the cause. Please come back to me with the report.',
  },
];

/** Adds a ready text, or takes it out again. What the doctor typed stays. */
export function toggleQuickText(current, text) {
  if (current.includes(text)) return current.replace(text, '').trim();
  return [current.trim(), text].filter(Boolean).join('\n');
}
