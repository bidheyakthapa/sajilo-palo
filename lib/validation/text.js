// Everything that draws nothing, except the two joiners that Nepali spelling needs
// and the characters that count as spaces. The database refuses one of them, NUL.
const INVISIBLE = /(?![\u200C\u200D\s])[\p{Cc}\p{Default_Ignorable_Code_Point}]/gu;

/** Removes invisible characters, and turns any run of spaces and new lines into one space. */
export function cleanLine(text) {
  return text.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
}

/** The same for a text with several lines. The lines stay as they are. */
export function cleanLines(text) {
  return text.replace(INVISIBLE, '').trim();
}
