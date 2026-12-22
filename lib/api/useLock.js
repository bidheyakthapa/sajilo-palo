'use client';

import { useRef, useState } from 'react';

/**
 * Stops an action from starting twice, such as on a double click.
 * `lock` returns false when the action is already running.
 */
export function useLock() {
  const [isLocked, setIsLocked] = useState(false);
  // A second click can come before React has drawn the button as disabled. A ref changes at once.
  const isRunning = useRef(false);

  function lock() {
    if (isRunning.current) return false;
    isRunning.current = true;
    setIsLocked(true);
    return true;
  }

  function unlock() {
    isRunning.current = false;
    setIsLocked(false);
  }

  return { isLocked, lock, unlock };
}
