'use client';

import { useRef, useState } from 'react';

/**
 * Stops an action from starting twice, such as on a double click.
 * `lock` returns false when the action is already running. `isLocked` is for drawing the page, and
 * `isRunning()` is for events, because it is never late.
 */
export function useLock() {
  const [isLocked, setIsLocked] = useState(false);
  // A second click can come before React has drawn the button as disabled. A ref changes at once.
  const running = useRef(false);

  function lock() {
    if (running.current) return false;
    running.current = true;
    setIsLocked(true);
    return true;
  }

  function unlock() {
    running.current = false;
    setIsLocked(false);
  }

  const isRunning = () => running.current;

  return { isLocked, isRunning, lock, unlock };
}
