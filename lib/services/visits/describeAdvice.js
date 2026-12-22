const LONGEST_TITLE = 40;

/** The title when the doctor wrote nothing short enough. */
export const PLAIN_TITLE = 'Your visit';

// Up to a full stop with a space after it, or the end of the line. 'Dr.' does not end a sentence.
const FIRST_SENTENCE = /^(.+?)(?:(?<!\bDr)[.।]\s+|\.?\s*\n|\.?$)([\s\S]*)$/;

/**
 * Turns what the doctor wrote into a title, a text and what was said earlier in the same visit.
 * `summaries` has the newest first. 'Viral fever. Rest at home.' gives the title 'Viral fever'.
 */
export function describeAdvice([newest, ...older]) {
  const earlier = older.filter((summary) => summary.trim() !== '').reverse();
  const summary = newest.trim();
  if (summary === '') {
    return { title: PLAIN_TITLE, text: 'Your doctor has explained this in person.', earlier };
  }

  const [, start, rest] = summary.match(FIRST_SENTENCE);
  if (start.length > LONGEST_TITLE) return { title: PLAIN_TITLE, text: summary, earlier };
  return { title: start, text: rest.trim(), earlier };
}
