/** A number such as M14, as big as it can be. A longer one, such as M114, is made smaller. */
export function TokenCode({ children }) {
  const size = children.length > 3 ? 'text-number' : 'text-token -ml-1.5';
  return <span className={`block font-extrabold ${size}`}>{children}</span>;
}
