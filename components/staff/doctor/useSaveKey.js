import { useEffect, useEffectEvent, useRef } from 'react';
import { isBoxOpen } from '@/components/ui/isBoxOpen';

/**
 * Give the answer to a form as its `ref`. Ctrl and Enter then saves it from anywhere on the page.
 * With `isOff`, nothing happens: a quick second press was meant for the patient before.
 */
export function useSaveKey(isOff) {
  const form = useRef(null);
  const handleKey = useEffectEvent((event) => {
    const isSaveKey = event.key === 'Enter' && (event.ctrlKey || event.metaKey);
    if (isSaveKey && !event.repeat && !isOff && !isBoxOpen()) form.current.requestSubmit();
  });

  useEffect(() => {
    const listen = (event) => handleKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  return form;
}
