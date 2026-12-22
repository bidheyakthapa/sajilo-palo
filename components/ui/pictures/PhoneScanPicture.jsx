/** A phone pointing its camera at a code. */
export function PhoneScanPicture() {
  return (
    <svg aria-hidden="true" width="96" height="176" viewBox="0 0 96 176" className="block shrink-0">
      <rect x="2" y="2" width="92" height="172" rx="14" className="fill-brand" />
      <rect x="11" y="16" width="74" height="132" rx="3" className="fill-ink" />
      <path
        d="M24 48V34h14M72 48V34H58M24 114v14h14M72 114v14H58"
        strokeWidth="5"
        className="fill-none stroke-brand"
      />
      <rect x="36" y="158" width="24" height="5" rx="2.5" className="fill-ink" />
    </svg>
  );
}
