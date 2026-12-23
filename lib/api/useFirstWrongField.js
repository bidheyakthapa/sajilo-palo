'use client';

import { useEffect, useState } from 'react';
import { findFirstWrongField, goToField } from '@/lib/api/firstWrongField';

// The second click of a double click must still meet the same button. If the page moved at once,
// it would press whatever comes under the mouse.
const WAIT_FOR_SECOND_CLICK = 400;

/**
 * After a refused form, goes to its first wrong field. Call the returned function with the form
 * element. It waits until the messages are drawn.
 */
export function useFirstWrongField() {
  const [refused, setRefused] = useState(null);

  useEffect(() => {
    if (!refused) return undefined;
    const timer = setTimeout(() => {
      const field = findFirstWrongField(refused.form);
      if (field) goToField(field);
    }, WAIT_FOR_SECOND_CLICK);
    return () => clearTimeout(timer);
  }, [refused]);

  return (form) => setRefused({ form });
}
