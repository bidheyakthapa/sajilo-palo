'use client';

import { useEffect, useState } from 'react';
import { findFirstWrongField, goToField } from '@/lib/api/firstWrongField';
import { whenIdle } from '@/lib/api/whenIdle';

// The second click of a double click must still meet the same button, and Windows allows half a
// second between the two. If the page moved at once, it would press whatever is there then.
const WAIT_FOR_SECOND_CLICK = 600;

/**
 * After a refused form, goes to its first wrong field. Call the returned function with the form
 * element. It waits until the messages are drawn. It does nothing if the person goes on typing or
 * clicking meanwhile, because the rest of their words would land in another field.
 */
export function useFirstWrongField() {
  const [refused, setRefused] = useState(null);

  useEffect(() => {
    if (!refused) return undefined;
    return whenIdle(() => {
      const field = findFirstWrongField(refused.form);
      if (field) goToField(field);
    }, WAIT_FOR_SECOND_CLICK);
  }, [refused]);

  return (form) => setRefused({ form });
}
