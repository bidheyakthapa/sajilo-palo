import { useEffect, useEffectEvent } from 'react';
import { isBoxOpen } from '@/components/ui/isBoxOpen';

/**
 * Runs the main action when Enter is pressed. If a button or a field has the focus, Enter
 * belongs to that. Holding the key down counts once. With `isOff`, nothing happens.
 */
export function useEnterKey(action, isOff) {
  const handleKey = useEffectEvent((event) => {
    const isForUs = event.key === 'Enter' && !event.repeat && event.target === document.body;
    if (isForUs && !isOff && !isBoxOpen()) action();
  });

  useEffect(() => {
    const listen = (event) => handleKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);
}
