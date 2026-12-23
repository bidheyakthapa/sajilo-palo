import Link from 'next/link';
import { describeRelation } from '@/lib/describeRelation';

const CARDS = {
  senior: 'Senior citizen, seen sooner',
};

/** Someone in the family. A number they have now is a link to its ticket. */
export function PersonRow({ person }) {
  const { name, relation, age, card, numbers } = person;
  const cardNote = card && ` ${CARDS[card] ?? 'Seen sooner'}`;

  return (
    // A number that does not fit beside a long name goes under it.
    <li className="flex flex-wrap items-center gap-x-2 gap-y-3 border-t border-line pt-5 pb-3.5">
      <div className="max-w-full flex-1 leading-tight wrap-break-word">
        <p className="text-name leading-none font-bold tracking-[-0.6px]">{name}</p>
        <p className="mt-1.5 text-small text-muted">
          {describeRelation(relation)}, {age} years{cardNote ? `.${cardNote}` : ''}
        </p>
      </div>
      {numbers.map((number) => (
        <NumberLink key={number.ticketId} number={number} />
      ))}
    </li>
  );
}

function NumberLink({ number }) {
  return (
    <Link
      href={`/patient/ticket/${number.ticketId}`}
      className="shrink-0 rounded-md bg-brand px-3.5 pt-2.5 pb-1 text-center leading-none text-white"
    >
      <span className="block text-hint font-medium">{number.isInLine ? 'In line' : 'Waiting'}</span>
      <span className="mt-1 block text-large leading-none font-extrabold">{number.code}</span>
    </Link>
  );
}
