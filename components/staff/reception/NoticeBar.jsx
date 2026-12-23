/** The dark bar that says what was just done, with what can still be done about it. */
export function NoticeBar({ ref, text, isBusy, onPrintAgain, onUndo }) {
  return (
    <div
      ref={ref}
      role="status"
      className="sticky bottom-4 mt-auto flex min-h-18 flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-ink py-3 pr-3.5 pl-5.5 text-white"
    >
      <span className="grow pt-1">{text}</span>
      {onPrintAgain && <BarButton onClick={onPrintAgain}>Print again</BarButton>}
      {onUndo && (
        <BarButton disabled={isBusy} onClick={onUndo}>
          Undo
        </BarButton>
      )}
    </div>
  );
}

/** While it is off, it keeps the keyboard focus. Otherwise the next Enter would call someone. */
function BarButton({ disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-disabled={Boolean(disabled)}
      onClick={disabled ? undefined : onClick}
      className="min-h-12 rounded-md border-2 border-white px-4 pt-1.5 text-small font-semibold hover:bg-white/15 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
    >
      {children}
    </button>
  );
}
