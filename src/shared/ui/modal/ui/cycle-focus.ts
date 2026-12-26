import type { KeyboardEvent } from "react";

export function cycleDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (
    event.key !== "Tab" ||
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  const dialog = event.currentTarget;
  if (!(event.target instanceof HTMLElement) || !dialog.contains(event.target))
    return;
  // Leave intermediate stops and radio group navigation to the browser.
  const controls = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable="true"]',
    ),
  ).filter(
    (node) =>
      node.tabIndex >= 0 &&
      !node.matches(":disabled") &&
      !node.closest("[inert]") &&
      node.getClientRects().length &&
      getComputedStyle(node).visibility === "visible",
  );
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (event.target !== (event.shiftKey ? first : last)) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}
