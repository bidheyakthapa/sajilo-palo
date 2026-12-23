/** ['morning', 'day', 'night'] gives 'morning, day and night'. */
export function joinWithAnd(words) {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}
