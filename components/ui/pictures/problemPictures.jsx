import { Picture } from '@/components/ui/pictures/Picture';

export function ThermometerPicture({ size }) {
  return (
    <Picture size={size}>
      <g transform="rotate(38 32 32)">
        <rect x="24" y="3" width="16" height="44" rx="8" className="fill-ink" />
        <circle cx="32" cy="49" r="12" className="fill-ink" />
        <rect x="29.5" y="20" width="5" height="26" className="fill-picture-light" />
        <circle cx="32" cy="49" r="6.5" className="fill-picture-light" />
      </g>
    </Picture>
  );
}

export function BearPicture({ size }) {
  return (
    <Picture size={size}>
      <g className="fill-ink">
        <circle cx="14" cy="18" r="8" />
        <circle cx="50" cy="18" r="8" />
        <circle cx="32" cy="35" r="23" />
      </g>
      <circle cx="24" cy="31" r="3.2" className="fill-white" />
      <circle cx="40" cy="31" r="3.2" className="fill-white" />
      <path
        d="M22 41c5 6 15 6 20 0"
        strokeWidth="4.5"
        strokeLinecap="round"
        className="fill-none stroke-picture-light"
      />
    </Picture>
  );
}

export function ToothPicture({ size }) {
  return (
    <Picture size={size}>
      <path
        transform="translate(-1 -1) scale(2.75)"
        d="M12 5.5C10 4 7.5 3.5 6 5c-2 2-1 5 0 8 .6 2 .8 7 2.5 7S10.5 15 12 15s1.8 5 3.5 5 1.9-5 2.5-7c1-3 2-6 0-8-1.5-1.5-4-1-6 .5z"
        className="fill-ink"
      />
      <path
        d="M19 24c0-4 2-6 6-6"
        strokeWidth="4.5"
        strokeLinecap="round"
        className="fill-none stroke-picture-light"
      />
    </Picture>
  );
}

export function EyePicture({ size }) {
  return (
    <Picture size={size}>
      <path d="M2 32S13 12 32 12s30 20 30 20-11 20-30 20S2 32 2 32z" className="fill-ink" />
      <circle cx="32" cy="32" r="13" className="fill-white" />
      <circle cx="32" cy="32" r="7.5" className="fill-picture-light" />
    </Picture>
  );
}

export function PlasterPicture({ size }) {
  return (
    <Picture size={size}>
      <g transform="rotate(-38 32 32)" className="fill-ink">
        <rect x="1" y="20" width="62" height="24" rx="12" />
        <rect x="21" y="20" width="22" height="24" className="fill-picture-light" />
        <circle cx="28" cy="28" r="2" />
        <circle cx="36" cy="28" r="2" />
        <circle cx="28" cy="36" r="2" />
        <circle cx="36" cy="36" r="2" />
      </g>
    </Picture>
  );
}

export function SpeechPicture({ size }) {
  return (
    <Picture size={size}>
      <path d="M5 8h54v36H33L19 58V44H5z" className="fill-ink" />
      <g className="fill-picture-light">
        <circle cx="20" cy="26" r="4" />
        <circle cx="32" cy="26" r="4" />
        <circle cx="44" cy="26" r="4" />
      </g>
    </Picture>
  );
}
