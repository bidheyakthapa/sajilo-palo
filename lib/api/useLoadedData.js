'use client';

import useSWR from 'swr';
import { getJson } from '@/lib/api/request';

/**
 * Loads data once, for a page with a form. Refreshing every 5 seconds would change the boxes while
 * someone types. Call `refresh` after saving.
 */
export function useLoadedData(path) {
  const { data, error, mutate } = useSWR(path, getJson, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });
  return { data, error, refresh: () => mutate() };
}
