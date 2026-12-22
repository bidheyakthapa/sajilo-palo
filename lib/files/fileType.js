/** The first bytes of each kind of file. They say what a file really is. */
const FIRST_BYTES = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

/**
 * Whether the content of a file fits the type that the browser gave it. Anyone can rename
 * page.html to report.pdf, and then the browser says that it is a PDF.
 */
export function hasContentOf(type, bytes) {
  return FIRST_BYTES[type].every((byte, index) => bytes[index] === byte);
}
