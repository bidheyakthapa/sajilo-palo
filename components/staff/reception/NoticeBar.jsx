/** The dark bar that says what was just done, with a way back when there is one. */
export function NoticeBar({ text, onUndo, isBusy }) {
  return (
    <div
      role="status"
      className="sticky bottom-4 mt-auto flex min-h-18 items-center gap-4 rounded-md bg-ink py-3 pr-3.5 pl-5.5 text-white"
    >
      <span className="grow pt-1">{text}</span>
      {onUndo && (
        <button
          type="button"
          disabled={isBusy}
          onClick={onUndo}
          className="min-h-12 rounded-md border-2 border-white px-4 pt-1.5 text-small font-semibold hover:bg-white/15"
        >
          Undo
        </button>
      )}
    </div>
  );
}
