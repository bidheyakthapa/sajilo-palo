/** One room or desk: the number that is there now, and the next two. Teal means "go now". */
export function RoomColumn({ room, callText }) {
  const { name, code, isCalled, next, statusText } = room;
  // A number such as M114 is wider than one third of the screen, so it is made smaller.
  const size = code?.length > 3 ? 'text-wall-long' : 'text-wall';
  return (
    <li
      className={`flex min-w-0 flex-col px-8 pt-7.5 pb-5.5 ${isCalled ? 'bg-brand text-white' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-title font-semibold">
        <h2>{name}</h2>
        {isCalled && <p>{callText}</p>}
      </div>
      <p className={`my-auto -ml-2 py-8 font-extrabold ${size}`}>{code ?? '–'}</p>
      {statusText && (
        <p className="mb-4 text-heading font-semibold first-letter:uppercase">{statusText}</p>
      )}
      <p
        className={`border-t-3 border-dotted pt-5 text-entry leading-tight font-medium ${isCalled ? 'border-white' : 'border-chip-edge'}`}
      >
        Next <strong className="ml-2">{next.join(', ') || 'nobody'}</strong>
      </p>
    </li>
  );
}
