/**
 * One room or desk: the number that is there now, and the next two. Teal means "go now".
 * With `isInRows`, there are two rows of rooms, so each one is lower.
 */
export function RoomColumn({ room, callText, isInRows }) {
  const { name, code, isCalled, next, statusText } = room;
  // A number such as M114 is wider than the others, so it is made smaller.
  const oneRowSize = code?.length > 3 ? 'text-wall-long' : 'text-wall';
  const size = isInRows ? 'text-wall-row' : oneRowSize;
  return (
    <li
      className={`@container flex min-h-0 min-w-0 flex-col px-8 pt-5 pb-4 ${isCalled ? 'bg-brand text-white' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-wall-title leading-tight font-semibold">
        <h2>{name}</h2>
        {isCalled && <p>{callText}</p>}
      </div>
      <p className={`my-auto -ml-1 font-extrabold ${isInRows ? 'py-1' : 'py-5'} ${size}`}>
        {code ?? '–'}
      </p>
      {statusText && (
        <p className="mb-2 text-heading font-semibold first-letter:uppercase">{statusText}</p>
      )}
      <p
        className={`border-t-3 border-dotted pt-3 text-wall-next leading-tight font-medium ${isCalled ? 'border-white' : 'border-chip-edge'}`}
      >
        Next <strong className="ml-2">{next.join(', ') || 'nobody'}</strong>
      </p>
    </li>
  );
}
