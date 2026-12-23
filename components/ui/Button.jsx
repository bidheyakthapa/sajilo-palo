import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

const LOOKS = {
  primary: 'bg-brand font-semibold text-white hover:bg-brand-dark',
  soft: 'bg-brand-soft font-semibold text-brand-dark hover:bg-line',
  outline: 'border-2 border-ink bg-white font-semibold text-ink hover:bg-brand-soft',
  marked: 'border-2 border-ink bg-brand-soft font-semibold text-ink hover:bg-line',
};

// The extra space on top centres the text, because this font sits high in its line.
const SIZES = {
  small: 'min-h-12 rounded-md px-4 pt-1.5 text-small',
  medium: 'min-h-15 rounded-button px-5 pt-1.5 text-body',
  large: 'min-h-17 rounded-button px-5.5 pt-2 text-button',
  huge: 'min-h-23 rounded-button px-5.5 pt-2 text-large',
};

const OFF = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

const LINK = 'font-medium underline decoration-1 underline-offset-5';
const LINK_COLOURS = { danger: 'text-danger', link: 'text-ink' };

/**
 * A button, or a link that looks like one when `href` is given.
 * `look` is primary, soft, outline, danger or link for underlined text, or marked for a second
 * button that needs attention now.
 * `keyHint` only shows a key such as "Enter". The page itself must listen for that key.
 * A `disabled` button ignores a press but keeps the keyboard focus. The browser's own way loses
 * the focus, and then the next Enter would press something else on the page.
 */
export function Button({
  look = 'primary',
  size = 'large',
  arrow,
  keyHint,
  href,
  disabled,
  onClick,
  children,
  ...rest
}) {
  const Element = href ? Link : 'button';
  const target = href ? { href } : { type: 'button', 'aria-disabled': Boolean(disabled) };
  const style = LINK_COLOURS[look]
    ? `${LINK} ${LINK_COLOURS[look]} ${size === 'medium' ? 'min-h-15' : 'min-h-12'}`
    : `w-full ${LOOKS[look]} ${SIZES[size]}`;
  const position = arrow || keyHint ? 'justify-between text-left' : 'justify-center text-center';

  return (
    <Element
      {...target}
      {...rest}
      onClick={disabled ? ignorePress : onClick}
      className={`flex items-center gap-3 leading-tight ${position} ${style} ${OFF}`}
    >
      {children}
      {keyHint && <KeyHint>{keyHint}</KeyHint>}
      {arrow && <ArrowRight aria-hidden="true" size={26} className="-mt-2 shrink-0" />}
    </Element>
  );
}

// It also stops a button of a form from sending it.
function ignorePress(event) {
  event.preventDefault();
}

function KeyHint({ children }) {
  return (
    <kbd
      aria-hidden="true"
      className="-mt-1.5 shrink-0 rounded-md bg-brand-dark px-2.5 pt-1 font-sans text-hint text-white"
    >
      {children}
    </kbd>
  );
}
