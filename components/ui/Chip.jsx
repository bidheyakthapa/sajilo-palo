const SIZES = {
  small: 'min-h-12 px-2.5 pt-1.5 sm:px-4 text-small font-semibold',
  large: 'min-h-16 px-2 pt-2 text-subtitle font-bold',
  tall: 'min-h-26 flex-col px-1 pt-2.5 text-small font-medium',
};

/** One choice that can be switched on or off. `detail` is extra text on the right. */
export function Chip({ chosen, detail, size = 'small', children, ...buttonProps }) {
  const colours = chosen
    ? 'border-brand bg-brand-soft text-brand-dark'
    : 'border-chip-edge bg-white text-ink hover:border-brand';
  const position = detail ? 'justify-between text-left' : 'justify-center text-center';

  return (
    <button
      type="button"
      {...buttonProps}
      aria-pressed={Boolean(chosen)}
      className={`flex flex-wrap items-center gap-x-1.5 rounded-md border-2 leading-tight ${SIZES[size]} ${colours} ${position}`}
    >
      {children}
      {detail && <span className="font-medium whitespace-nowrap">{detail}</span>}
    </button>
  );
}
