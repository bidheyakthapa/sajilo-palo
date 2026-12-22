import Link from 'next/link';

/**
 * The printed hospital token: a teal block with a dotted tear line and two notches.
 * `bottom` is the part under the tear line. With `href` the whole ticket is a link.
 */
export function Ticket({ children, bottom, href }) {
  const Element = href ? Link : 'div';

  return (
    <Element
      {...(href && { href })}
      className="block overflow-hidden rounded-md bg-brand font-medium text-white"
    >
      <div className="px-6 py-5.5">{children}</div>
      <div className="relative border-t-3 border-dotted border-white">
        <Notch side="-left-3.25" />
        <Notch side="-right-3.25" />
      </div>
      <div className="flex min-h-16 items-center justify-between px-6 pt-2">{bottom}</div>
    </Element>
  );
}

function Notch({ side }) {
  return <div className={`absolute -top-3.5 size-6.5 rounded-full bg-white ${side}`} />;
}
