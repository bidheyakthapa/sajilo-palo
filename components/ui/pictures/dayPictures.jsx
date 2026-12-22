import { Picture } from '@/components/ui/pictures/Picture';

const HALF_CIRCLE = [-60, -30, 0, 30, 60];
const FULL_CIRCLE = [0, 45, 90, 135, 180, 225, 270, 315];

export function SunrisePicture({ size }) {
  return (
    <Picture size={size}>
      <path d="M14 42a18 18 0 0 1 36 0z" className="fill-sun" />
      {HALF_CIRCLE.map((angle) => (
        <rect
          key={angle}
          x="29.5"
          y="8"
          width="5"
          height="9"
          transform={`rotate(${angle} 32 42)`}
          className="fill-sun"
        />
      ))}
      <rect x="4" y="46" width="56" height="5" className="fill-ink" />
    </Picture>
  );
}

export function SunPicture({ size }) {
  return (
    <Picture size={size}>
      <circle cx="32" cy="32" r="13" className="fill-sun" />
      {FULL_CIRCLE.map((angle) => (
        <rect
          key={angle}
          x="29.5"
          y="3"
          width="5"
          height="10"
          transform={`rotate(${angle} 32 32)`}
          className="fill-sun"
        />
      ))}
    </Picture>
  );
}

export function MoonPicture({ size }) {
  return (
    <Picture size={size}>
      <path d="M52 40A23 23 0 1 1 26 10a19 19 0 0 0 26 30z" className="fill-sun" />
    </Picture>
  );
}

/** A short line, for a time of day with nothing to take. */
export function DashPicture({ size }) {
  return (
    <Picture size={size}>
      <rect x="22" y="30" width="20" height="4" className="fill-chip-edge" />
    </Picture>
  );
}
