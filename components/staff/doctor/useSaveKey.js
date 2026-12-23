import { useEffect, useRef } from 'react';
import { isBoxOpen } from '@/components/ui/isBoxOpen';

/** Give the answer to a form as its `ref`. Ctrl and Enter then saves it from anywhere. */
export function useSaveKey() {
  const form = useRef(null);

  useEffect(() => {
    function listen(event) {
      const isSaveKey = event.key === 'Enter' && (event.ctrlKey || event.metaKey);
      if (isSaveKey && !event.repeat && !isBoxOpen()) form.current.requestSubmit();
    }
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  return form;
}
