const SIGNS_OF_LIFE = ['keydown', 'input', 'pointerdown', 'click'];

/**
 * Does `work` after some milliseconds, but not if the person presses, types or clicks anything
 * before that. Returns a function that calls it off.
 */
export function whenIdle(work, milliseconds) {
  function stop() {
    clearTimeout(timer);
    SIGNS_OF_LIFE.forEach((name) => window.removeEventListener(name, stop, true));
  }
  const timer = setTimeout(() => {
    stop();
    work();
  }, milliseconds);
  // `true` hears it first, even if something on the page keeps the event to itself.
  SIGNS_OF_LIFE.forEach((name) => window.addEventListener(name, stop, true));
  return stop;
}
