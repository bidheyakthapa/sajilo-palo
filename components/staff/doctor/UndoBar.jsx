import { useLayoutEffect, useRef } from 'react';
import { NoticeBar } from '@/components/staff/reception/NoticeBar';

/**
 * What was just saved, with Undo. When the bar goes away while Undo has the keyboard focus, the
 * focus moves to `nextFocus`, a ref. If it got lost, the next Enter would call or start someone.
 */
export function UndoBar({ nextFocus, ...barProps }) {
  const bar = useRef(null);

  useLayoutEffect(() => {
    const element = bar.current;
    const next = nextFocus.current;
    return () => {
      if (element.contains(document.activeElement) && next) holdFocus(next);
    };
  }, [nextFocus]);

  return <NoticeBar ref={bar} {...barProps} />;
}

/**
 * Lets a part of the page have the focus once. A click or the Tab key ends it, and Enter works for
 * the whole page again. With a tabIndex that stays, every click on a text would stop Enter.
 */
function holdFocus(element) {
  const events = new AbortController();
  function release() {
    events.abort();
    element.removeAttribute('tabindex');
    element.blur();
  }
  element.tabIndex = -1;
  element.focus({ preventScroll: true });
  element.addEventListener('blur', release, { signal: events.signal });
  element.addEventListener('pointerdown', release, { signal: events.signal });
}
