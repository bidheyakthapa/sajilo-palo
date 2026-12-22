import { useEffect, useEffectEvent } from 'react';

/**
 * Runs the main action when Enter is pressed. If a button or a field has the focus, Enter
 * belongs to that. Holding the key down counts once.
 */
export function useEnterKey(action) {
  const handleKey = useEffectEvent((event) => {
    if (event.key === 'Enter' && !event.repeat && event.target === document.body) action();
  });

  useEffect(() => {
    const listen = (event) => handleKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);
}
