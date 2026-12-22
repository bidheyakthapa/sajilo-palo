import Link from 'next/link';

/**
 * One big square to tap. With `href` it is a link. `note` is a small text under the name.
 * A faded tile can still be tapped, so that the page can say why it is not available.
 */
export function ChoiceTile({ picture, note, faded, href, onClick, children }) {
  const Element = href ? Link : 'button';
  const target = href ? { href } : { type: 'button', onClick, 'aria-disabled': Boolean(faded) };

  return (
    <Element
      {...target}
      className="flex min-h-47.5 flex-col justify-between border-r border-b border-line px-7 pt-7 pb-4 text-left -outline-offset-3! hover:bg-brand-soft aria-disabled:hover:bg-white"
    >
      <span className={faded ? 'opacity-35' : ''}>{picture}</span>
      <span className={faded ? 'text-muted' : ''}>
        <span className="block text-large leading-tight font-bold">{children}</span>
        {note && <span className="block text-small">{note}</span>}
      </span>
    </Element>
  );
}
