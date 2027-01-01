import type { KeyboardEvent } from "react";

// react-select перехватывает Escape даже при закрытом меню.
export function handleSelectEscape(event: KeyboardEvent, close: () => void) {
  if (
    event.key === "Escape" &&
    !event.defaultPrevented &&
    !event.nativeEvent.isComposing &&
    event.target instanceof HTMLInputElement &&
    event.target.matches('[role="combobox"][aria-expanded="false"]')
  ) {
    event.preventDefault();
    close();
  }
}
