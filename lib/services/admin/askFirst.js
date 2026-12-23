/*
 * A change that touches people who are booked or waiting is not saved at once. The service answers
 * with a question that says what will happen, and the page shows it. When the admin agrees, the
 * page sends the same text back as `agreedTo`. If something changed meanwhile, the text is
 * different, so the admin is asked again. Nobody can agree to something they have not read.
 */

/** Turns the sentences into a question, or returns null when there is nothing left to ask. */
export function askFirst(sentences, agreedTo) {
  const question = sentences.join('\n');
  return question === '' || question === agreedTo ? null : { question };
}

/** 'countOf(1, "visit")' gives '1 visit', and 3 gives '3 visits'. */
export function countOf(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
