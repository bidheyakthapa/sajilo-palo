/**
 * The left side of a page. On a tablet it is above the rest, so it is in columns there. Then the
 * form stays in sight when someone taps a name.
 */
export function PickSection({ title, children }) {
  return (
    <section className="grid content-start gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
      <h1 className="mb-1 text-heading font-bold sm:col-span-full">{title}</h1>
      {children}
    </section>
  );
}

/** The names to choose from. `items` are { id, title, detail }. One of them is open. */
export function PickList({ items, chosenId, onChoose }) {
  return items.map(({ id, title, detail }) => {
    const isChosen = id === chosenId;
    const look = isChosen
      ? 'border-brand bg-brand-soft text-brand-dark'
      : 'border-chip-edge bg-white hover:border-brand';
    return (
      <button
        key={id}
        type="button"
        aria-pressed={isChosen}
        onClick={() => isChosen || onChoose(id)}
        className={`min-h-18 rounded-md border-2 px-5 pt-3 pb-1.5 text-left leading-tight ${look}`}
      >
        <span className="block font-bold">{title}</span>
        <span className="block text-label">{detail}</span>
      </button>
    );
  });
}
