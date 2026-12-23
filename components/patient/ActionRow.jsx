import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

const SIZES = {
  large: { row: 'min-h-26', title: 'text-name tracking-[-0.6px]', detail: 'mt-1.5' },
  medium: { row: 'min-h-19', title: 'text-subtitle', detail: 'mt-0.5' },
  small: { row: 'min-h-19', title: 'text-button', detail: 'mt-0.5' },
};

/**
 * One line to tap, with an arrow. With `href` it is a link, and with `onClick` a button.
 * `icon` replaces the arrow. `isUrgent` makes the detail red.
 */
export function ActionRow({
  title,
  detail,
  size = 'medium',
  icon: Icon = ArrowRight,
  isUrgent = false,
  href,
  ...rest
}) {
  const Element = href ? Link : 'button';
  const target = href ? { href } : { type: 'button' };
  const look = SIZES[size];

  return (
    <Element
      {...target}
      {...rest}
      className={`flex w-full items-center gap-3.5 border-t border-line pt-3 pb-2 text-left ${look.row}`}
    >
      <span className="grow leading-tight">
        <span className={`block font-bold ${look.title}`}>{title}</span>
        {detail && (
          <span
            className={`block text-small ${isUrgent ? 'text-danger' : 'text-muted'} ${look.detail}`}
          >
            {detail}
          </span>
        )}
      </span>
      <Icon aria-hidden="true" size={26} className="-mt-2 shrink-0" />
    </Element>
  );
}
