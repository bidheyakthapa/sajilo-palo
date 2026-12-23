import { useEffect, useEffectEvent } from 'react';
import { isBoxOpen } from '@/components/ui/isBoxOpen';

/**
 * Runs the main action when Enter is pressed. If a button or a field has the focus, Enter
 * belongs to that. Holding the key down counts once. With `isOff`, nothing happens.
 */
export function useEnterKey(action, isOff) {
  const handleKey = useEffectEvent((event) => {
    // With Ctrl it means Save on the doctor's screen, and nothing anywhere else.
    const isEnter = event.key === 'Enter' && !event.ctrlKey && !event.metaKey;
    const isForUs = isEnter && !event.repeat && event.target === document.body;
    if (isForUs && !isOff && !isBoxOpen()) action();
  });

  useEffect(() => {
    const listen = (event) => handleKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);
}
