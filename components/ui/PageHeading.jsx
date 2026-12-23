import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';

/**
 * The top of a patient page: a back arrow, a small text on the right, and the title.
 * Give `backHref` to go to a page, or `onBack` to go one step back on the same page.
 * With `savesSpace` it is smaller on a low screen, for a page with a long list.
 */
export function PageHeading({ title, backHref, onBack, aside, savesSpace }) {
  const hasTopRow = backHref || onBack || aside;
  const titleOnLowScreen = savesSpace ? 'low:text-large low:leading-tight' : '';
  const gapOnLowScreen = savesSpace ? 'low:mb-0' : '';

  return (
    <header>
      {hasTopRow && (
        <div
          className={`mb-2.5 flex min-h-12 items-center justify-between text-small font-medium ${gapOnLowScreen}`}
        >
          <BackArrow href={backHref} onClick={onBack} />
          <span>{aside}</span>
        </div>
      )}
      <h1 className={`text-title font-bold text-balance ${titleOnLowScreen}`}>{title}</h1>
    </header>
  );
}

function BackArrow({ href, onClick }) {
  const style = '-ml-3 flex size-12 items-center justify-center';
  const arrow = <ChevronLeft aria-hidden="true" size={34} className="-mt-2" />;

  if (href) {
    return (
      <Link href={href} aria-label="Back" className={style}>
        {arrow}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label="Back" className={style}>
        {arrow}
      </button>
    );
  }
  return <span />;
}
