/** One square of "What is the problem?". A faded one can still be tapped, to hear why. */
export function ProblemTile({ picture: Picture, title, detail, faded, ...buttonProps }) {
  return (
    <button
      type="button"
      {...buttonProps}
      aria-disabled={Boolean(faded)}
      className="flex min-h-45.5 flex-col justify-between gap-3 border-t border-line pt-5 pr-3.5 pb-3 pl-6 text-left -outline-offset-3! odd:border-r"
    >
      <span className={faded ? 'opacity-35' : ''}>
        <Picture />
      </span>
      <span className="leading-tight">
        <span className={`block text-subtitle font-bold ${faded ? 'text-muted' : ''}`}>
          {title}
        </span>
        <span className="mt-0.5 block text-label text-muted">
          {faded ? 'No walk-ins now' : detail}
        </span>
      </span>
    </button>
  );
}
