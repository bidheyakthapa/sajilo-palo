/** The frame for a small drawing. They are decoration, because the word is always beside them. */
export function Picture({ size = 62, children }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" className="block shrink-0">
      {children}
    </svg>
  );
}
