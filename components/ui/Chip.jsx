const SIZES = {
  small: 'min-h-12 px-2.5 pt-1.5 sm:px-4 text-small font-semibold',
  large: 'min-h-16 px-2 pt-2 text-subtitle font-bold',
  tall: 'min-h-26 flex-col px-1 pt-2.5 text-small font-medium low:min-h-19 low:pt-2',
};

/**
 * One choice that can be switched on or off. `detail` is extra text on the right.
 * A `faded` one can still be tapped, to hear why it cannot be chosen.
 */
export function Chip({ chosen, faded, detail, size = 'small', children, ...buttonProps }) {
  const colours = chosen
    ? 'border-brand bg-brand-soft text-brand-dark'
    : 'border-chip-edge bg-white text-ink hover:border-brand';
  const strength = faded ? 'opacity-40' : '';
  const position = detail ? 'justify-between text-left' : 'justify-center text-center';

  return (
    <button
      type="button"
      {...buttonProps}
      aria-pressed={Boolean(chosen)}
      aria-disabled={Boolean(faded)}
      className={`flex flex-wrap items-center gap-x-1.5 rounded-md border-2 leading-tight ${SIZES[size]} ${colours} ${position} ${strength}`}
    >
      {children}
      {detail && <span className="font-medium whitespace-nowrap">{detail}</span>}
    </button>
  );
}
