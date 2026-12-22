import { Picture } from '@/components/ui/pictures/Picture';

/** Set `onBrand` when the money is drawn on a teal block. */
export function MoneyPicture({ size, onBrand }) {
  return (
    <Picture size={size}>
      <rect x="3" y="14" width="58" height="36" rx="3" className={onBrand ? 'fill-white' : 'fill-ink'} />
      <g className={onBrand ? 'fill-brand' : 'fill-picture-light'}>
        <circle cx="32" cy="32" r="9" />
        <circle cx="12" cy="32" r="3" />
        <circle cx="52" cy="32" r="3" />
      </g>
    </Picture>
  );
}

export function FlaskPicture({ size }) {
  return (
    <Picture size={size}>
      <path
        d="M24 4h16v5h-3v15l15 27a6 6 0 0 1-5 9H17a6 6 0 0 1-5-9l15-27V9h-3z"
        className="fill-ink"
      />
      <path d="M21 42h22l6 11H15z" className="fill-picture-light" />
    </Picture>
  );
}

export function StethoscopePicture({ size }) {
  return (
    <Picture size={size}>
      <path
        d="M14 5v17a13 13 0 0 0 26 0V5M27 35v7a13 13 0 0 0 26 0v-6"
        strokeWidth="6"
        className="fill-none stroke-ink"
      />
      <circle cx="53" cy="30" r="7.5" className="fill-picture-light" />
    </Picture>
  );
}

export function DeskPicture({ size }) {
  return (
    <Picture size={size}>
      <circle cx="32" cy="14" r="10" className="fill-ink" />
      <path d="M14 44V40a18 14 0 0 1 36 0v4z" className="fill-ink" />
      <rect x="3" y="44" width="58" height="14" className="fill-picture-light" />
    </Picture>
  );
}

export function CapsulePicture({ size }) {
  return (
    <Picture size={size}>
      <g transform="rotate(-45 32 32)">
        <path d="M32 19H16a13 13 0 0 0 0 26h16z" className="fill-ink" />
        <path d="M32 19h16a13 13 0 0 1 0 26H32z" className="fill-picture-light" />
      </g>
    </Picture>
  );
}

export function BuildingPicture({ size }) {
  return (
    <Picture size={size}>
      <path d="M8 60V8h32v52zM44 60V26h13v34z" className="fill-ink" />
      <g className="fill-picture-light">
        <rect x="15" y="16" width="7" height="7" />
        <rect x="27" y="16" width="7" height="7" />
        <rect x="15" y="30" width="7" height="7" />
        <rect x="27" y="30" width="7" height="7" />
        <rect x="19" y="46" width="11" height="14" />
      </g>
    </Picture>
  );
}
