import { useId, useState } from 'react';
import { Chip } from '@/components/ui/Chip';

const FIRST_ONES = 4;

/**
 * Chips to tap on and off. The first few always show, and so does everything that is chosen.
 * "More" opens the whole list with a box to search in it.
 */
export function PickList({ title, items, chosenIds, onToggle }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const headingId = useId();

  // A button for one hidden choice would take as much room as the choice itself.
  const hasMore = items.length > FIRST_ONES + 1;
  const typed = search.trim().toLowerCase();
  const isShown = (item, index) => {
    if (chosenIds.includes(item.id)) return true;
    if (!hasMore) return true;
    return isOpen ? item.name.toLowerCase().includes(typed) : index < FIRST_ONES;
  };
  const shown = items.filter(isShown);

  function toggleList() {
    setIsOpen(!isOpen);
    setSearch('');
  }

  return (
    <div role="group" aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2">
      <h2 id={headingId} className="font-bold">
        {title}
      </h2>
      {isOpen && (
        <input
          type="search"
          autoFocus
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={keepEnter}
          aria-label={`Search in ${title.toLowerCase()}`}
          placeholder="Type to search"
          className="h-12 w-full rounded-md border border-field-edge px-3.5 pt-1 text-small placeholder:text-muted"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {shown.map(({ id, name }) => (
          <Chip key={id} chosen={chosenIds.includes(id)} onClick={() => onToggle(id)}>
            {name}
          </Chip>
        ))}
        {hasMore && (
          <Chip aria-expanded={isOpen} onClick={toggleList}>
            {isOpen ? 'Fewer' : 'More'}
          </Chip>
        )}
      </div>
      {shown.length === 0 && <p className="text-small text-muted">Nothing has this name.</p>}
    </div>
  );
}

// Enter in a search box would save the whole visit. Ctrl and Enter still does.
function keepEnter(event) {
  if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) event.preventDefault();
}
