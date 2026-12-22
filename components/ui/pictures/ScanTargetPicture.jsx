const CORNERS = [
  { x: 0, y: 0 },
  { x: 22, y: 0 },
  { x: 0, y: 22 },
];
const DOTS =
  'M9 1h2v2H9zM13 0h3v2h-3zM18 3h2v3h-2zM10 6h4v2h-4zM16 8h3v2h-3zM1 9h3v2H1zM6 10h5v2H6zM13 11h2v4h-2zM20 9h2v4h-2zM25 9h3v2h-3zM0 14h2v4H0zM4 15h4v2H4zM10 14h2v3h-2zM17 13h2v3h-2zM22 15h5v2h-5zM9 19h3v2H9zM14 18h4v2h-4zM20 19h2v3h-2zM25 20h3v3h-3zM10 23h2v5h-2zM14 22h3v2h-3zM18 24h4v2h-4zM14 26h3v3h-3zM24 25h2v3h-2z';

/** A drawing of a QR code on a white card. It is not a real code. */
export function ScanTargetPicture() {
  return (
    <svg aria-hidden="true" viewBox="-3 -3 35 35" className="block size-47.5 rounded-sm bg-white">
      <path d={DOTS} className="fill-ink" />
      {CORNERS.map(({ x, y }) => (
        <g key={`${x} ${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width="6" height="6" className="fill-none stroke-ink" />
          <rect x={x + 2} y={y + 2} width="3" height="3" className="fill-ink" />
        </g>
      ))}
    </svg>
  );
}
