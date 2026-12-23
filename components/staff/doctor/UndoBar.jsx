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
      if (element.contains(document.activeElement)) next?.focus({ preventScroll: true });
    };
  }, [nextFocus]);

  return <NoticeBar ref={bar} {...barProps} />;
}
