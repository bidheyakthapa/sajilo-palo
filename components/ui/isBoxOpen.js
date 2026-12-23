/** Whether a Dialog is in front of the page. Keys for the page behind it must then do nothing. */
export function isBoxOpen() {
  return document.querySelector('dialog[open]') !== null;
}
