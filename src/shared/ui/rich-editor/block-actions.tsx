import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/src/shared/libs/utils";
import { useEditorPopupPosition } from "./popup-position";

const shortcuts = {
  "Alt+ArrowUp": ["Alt+↑", "⌥↑"],
  "Alt+ArrowDown": ["Alt+↓", "⌥↓"],
  "Mod+C": ["Ctrl+C", "⌘C"],
  "Mod+X": ["Ctrl+X", "⌘X"],
  Delete: ["Del", "⌦"],
} as const;

export interface BlockAction {
  label: string;
  select: () => void;
  shortcut?: keyof typeof shortcuts;
  destructive?: boolean;
  disabled?: boolean;
}

export function pressedShortcut(event: KeyboardEvent) {
  if (event.shiftKey || event.nativeEvent.isComposing) return;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  if (event.altKey && !event.metaKey && !event.ctrlKey)
    return `Alt+${event.key}`;
  if (
    !event.altKey &&
    (isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey)
  ) {
    const key = /^Key([A-Z])$/.exec(event.code)?.[1] ?? event.key;
    return `Mod+${key.toUpperCase()}`;
  }
  if (!event.altKey && !event.metaKey && !event.ctrlKey) return event.key;
}

const rowClass =
  "flex h-7 w-full any-pointer-coarse:min-h-11 items-center gap-3 whitespace-nowrap rounded-md px-2 text-left font-ui text-sm outline-none hover:bg-base-sunken focus-visible:bg-primary-subtitle disabled:opacity-45";

export function BlockActions({
  actions,
  formats,
  close,
}: {
  actions: BlockAction[];
  formats?: BlockAction[];
  close: () => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const [showFormats, setShowFormats] = useState(false);
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const items = showFormats && formats ? formats : actions;

  useEditorPopupPosition(popup, {
    itemCount: items.length,
    getAnchorRect: () =>
      popup.current?.parentElement
        ?.querySelector("[data-block-start]")
        ?.getBoundingClientRect(),
    preferredWidth: 212,
    maxHeight: 248,
  });

  useLayoutEffect(() => {
    const menu = popup.current;
    if (!menu) return;
    menu.scrollTop = 0;
    menu.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({
      preventScroll: true,
    });
  }, [showFormats]);

  useLayoutEffect(() => {
    const menu = popup.current;
    const handle = menu?.parentElement?.querySelector("[data-block-start]");
    function dismissOutside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (menu?.contains(event.target) || handle?.contains(event.target))
        return;
      close();
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [close]);

  function dismiss() {
    popup.current?.parentElement
      ?.querySelector<HTMLButtonElement>("[data-block-start]")
      ?.focus({ preventScroll: true });
    close();
  }

  return (
    <div
      ref={popup}
      role="menu"
      aria-label={showFormats ? "Тип блока" : "Действия блока"}
      className="absolute z-30 overflow-y-auto overscroll-contain rounded-lg border border-base-border bg-base p-1 shadow-md"
      onMouseDown={(event) => {
        if ((event.target as Element).closest('[role="menuitem"]'))
          event.preventDefault();
      }}
      onKeyDown={(event) => {
        const { key, currentTarget } = event;
        if (key === "Tab") {
          dismiss();
          return;
        }
        if (key === "Escape" || (showFormats && key === "ArrowLeft")) {
          event.preventDefault();
          event.stopPropagation();
          if (showFormats) setShowFormats(false);
          else dismiss();
          return;
        }
        if (
          key === "ArrowRight" &&
          (event.target as HTMLElement).dataset.openFormats
        ) {
          event.preventDefault();
          setShowFormats(true);
          return;
        }
        const shortcut = pressedShortcut(event);
        const action = items.find(
          (item) => item.shortcut && item.shortcut === shortcut,
        );
        if (action) {
          event.preventDefault();
          event.stopPropagation();
          if (!action.disabled) action.select();
          return;
        }
        if (
          !["ArrowDown", "ArrowUp", "Home", "End"].includes(key) ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey
        )
          return;

        event.preventDefault();
        const buttons = Array.from(
          currentTarget.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled)",
          ),
        );
        const focused = buttons.findIndex((button) => button === event.target);
        const next =
          key === "Home"
            ? 0
            : key === "End"
              ? buttons.length - 1
              : (focused + (key === "ArrowDown" ? 1 : -1) + buttons.length) %
                buttons.length;
        buttons[next]?.focus();
      }}
    >
      {formats && (
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          data-open-formats={showFormats ? undefined : "true"}
          className={rowClass}
          onClick={() => setShowFormats(!showFormats)}
        >
          {showFormats && <ChevronLeft size={14} aria-hidden />}
          Изменить тип блока
          {!showFormats && (
            <ChevronRight className="ml-auto" size={14} aria-hidden />
          )}
        </button>
      )}
      {items.map(({ label, select, shortcut, disabled, destructive }) => (
        <button
          key={label}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={cn(rowClass, destructive && "text-red")}
          disabled={disabled}
          aria-keyshortcuts={shortcut?.replace(
            "Mod",
            isMac ? "Meta" : "Control",
          )}
          onClick={() => {
            if (showFormats) dismiss();
            select();
          }}
        >
          {label}
          {shortcut && (
            <kbd
              aria-hidden
              className="ml-auto font-ui text-[11px] text-base-dark-gray"
            >
              {shortcuts[shortcut][isMac ? 1 : 0]}
            </kbd>
          )}
        </button>
      ))}
    </div>
  );
}
