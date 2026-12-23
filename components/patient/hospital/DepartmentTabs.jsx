/** Chooses the department. More of them than fit can be scrolled sideways. */
export function DepartmentTabs({ departments, chosenId, onChoose }) {
  return (
    <div className="-mx-6 flex justify-between gap-4 overflow-x-auto border-b border-line px-6">
      {departments.map(({ id, name }) => {
        const isChosen = id === chosenId;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChoose(id)}
            className={`min-h-13 shrink-0 border-b-5 pt-1 text-small font-semibold -outline-offset-3! ${
              isChosen ? 'border-ink' : 'border-white text-muted'
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
