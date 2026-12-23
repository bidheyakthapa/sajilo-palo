// These keys change nothing in a field. With Ctrl or Cmd, a key can paste or undo, but then the
// field says that it changed, and that is stopped too.
const HARMLESS_KEYS = ['Tab', 'Escape', 'F5'];

/**
 * Event handlers for a form element. While `isHeld()` is true, nobody can change the form: every
 * letter, tap and click is stopped here, on its way in, before a field or button hears of it.
 * What the program itself changes still works.
 *
 * `inert` and `disabled` would take the keyboard focus away. The next Enter would then be for the
 * patient on the screen (useEnterKey), and after an error nobody could type on where they were.
 */
export function holdForm(isHeld) {
  const whileHeld = (stop) => (event) => {
    if (isHeld()) stop(event);
  };

  return {
    onMouseDownCapture: whileHeld(cancel), // a click elsewhere would move the focus
    onClickCapture: whileHeld(stopCompletely),
    onDropCapture: whileHeld(stopCompletely),
    onKeyDownCapture: whileHeld(cancelTyping),
    // Some keyboards on phones, and pasting with the mouse, come past the lines above. When a field
    // does not hear of a change, React puts its old text back.
    onChangeCapture: whileHeld((event) => event.stopPropagation()),
  };
}

function cancel(event) {
  event.preventDefault();
}

function stopCompletely(event) {
  event.preventDefault();
  event.stopPropagation();
}

function cancelTyping(event) {
  const isHarmless = HARMLESS_KEYS.includes(event.key) || event.ctrlKey || event.metaKey;
  if (!isHarmless) event.preventDefault();
}
