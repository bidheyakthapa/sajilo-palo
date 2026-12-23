// Where each person stands and how far down their head starts, so they are not all one height.
const PEOPLE_AHEAD = [
  { x: 84, top: 32 },
  { x: 144, top: 44 },
  { x: 204, top: 26 },
];

/**
 * A door, the people in front of you, and you in teal.
 * It draws three people at most, so the page must also say the real number in words.
 */
export function PeopleInLinePicture({ door, ahead }) {
  const people = PEOPLE_AHEAD.slice(0, ahead);

  return (
    <svg aria-hidden="true" viewBox="0 0 342 150" className="block w-full low:h-26">
      <path d="M0 150V22h58v128z" className="fill-ink" />
      <circle cx="47" cy="90" r="4" className="fill-white" />
      <text x="29" y="66" textAnchor="middle" fontSize="38" className="fill-white font-extrabold">
        {door}
      </text>
      {people.map(({ x, top }) => (
        <Person key={x} x={x} top={top} colour="fill-chip-edge" />
      ))}
      <Person x={282} top={36} colour="fill-brand" />
    </svg>
  );
}

function Person({ x, top, colour }) {
  return (
    <g className={colour}>
      <circle cx={x + 20} cy={top + 13} r="13" />
      <path d={`M${x} 150V${top + 50}a20 20 0 0 1 40 0V150z`} />
    </g>
  );
}
