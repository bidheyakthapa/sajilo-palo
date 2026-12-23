import { useEffect, useRef, useState } from 'react';

const FADE = 20; // the height of the white fade above the bar

/**
 * For a bar that stays at the bottom of the window while the form scrolls behind it. Give `bar` and
 * `lastField` as refs. The Tab key then never brings a field behind the bar, and `isMoreBelow` is
 * true while the last field is hidden there.
 */
export function useSaveBar() {
  const bar = useRef(null);
  const lastField = useRef(null);
  const [isMoreBelow, setIsMoreBelow] = useState(false);

  useEffect(() => {
    const page = document.documentElement;
    // Kept here, because the refs are empty already when the form goes away and is measured once more.
    const barElement = bar.current;
    const fieldElement = lastField.current;
    let view;

    function measure() {
      const height = barElement.offsetHeight;
      page.style.scrollPaddingBottom = `${height + FADE}px`;
      view?.disconnect();
      view = new IntersectionObserver(
        ([{ boundingClientRect, rootBounds }]) => {
          setIsMoreBelow(boundingClientRect.top + FADE > rootBounds.bottom);
        },
        { rootMargin: `0px 0px -${height}px 0px`, threshold: [0, 0.25, 0.5, 0.75, 1] },
      );
      view.observe(fieldElement);
    }

    const size = new ResizeObserver(measure);
    size.observe(barElement);
    return () => {
      size.disconnect();
      view?.disconnect();
      page.style.scrollPaddingBottom = '';
    };
  }, []);

  return { bar, lastField, isMoreBelow };
}
