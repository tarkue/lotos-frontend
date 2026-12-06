import { useLayoutEffect, useRef } from "react";
import { Button } from "../button";
import { Select } from "../select";

export interface BlockCommand {
  label: string;
  select: () => void;
}

export function BlockTypeSelect({
  commands,
  label = "Добавить элемент",
  disabled,
}: {
  commands: BlockCommand[];
  label?: string;
  disabled?: boolean;
}) {
  return (
    <Select
      aria-label={label}
      className="min-w-0 w-full sm:w-52"
      value={null}
      options={commands.map(({ label }, index) => ({
        label,
        value: String(index),
      }))}
      placeholder={label}
      noOptionsMessage={() => "Нет совпадений"}
      maxMenuHeight={180}
      isDisabled={disabled}
      onChange={(option) => {
        if (option) commands[Number(option.value)]?.select();
      }}
    />
  );
}

function visibleBounds(element: HTMLElement) {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const bounds = {
    left,
    top,
    right: left + (viewport?.width ?? document.documentElement.clientWidth),
    bottom: top + (viewport?.height ?? document.documentElement.clientHeight),
  };
  for (
    let ancestor: HTMLElement | null = element;
    ancestor &&
    ancestor !== document.body &&
    ancestor !== document.documentElement;
    ancestor = ancestor.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(ancestor);
    const rect = ancestor.getBoundingClientRect();
    if (/auto|scroll|hidden|clip/.test(overflowX)) {
      bounds.left = Math.max(bounds.left, rect.left);
      bounds.right = Math.min(bounds.right, rect.right);
    }
    if (/auto|scroll|hidden|clip/.test(overflowY)) {
      bounds.top = Math.max(bounds.top, rect.top);
      bounds.bottom = Math.min(bounds.bottom, rect.bottom);
    }
  }
  return bounds;
}

export function BlockSuggestions({
  id,
  commands,
  active,
  onHighlight,
  getAnchorRect,
}: {
  id: string;
  commands: BlockCommand[];
  active: number;
  onHighlight: (index: number) => void;
  getAnchorRect?: () => { top: number; bottom: number; left: number };
}) {
  const selected = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const menu = popup.current;
    const host = menu?.parentElement;
    if (!menu || !host) return;

    function place(menu: HTMLElement, host: HTMLElement) {
      const hostRect = host.getBoundingClientRect();
      const anchor = getAnchorRect?.() ?? hostRect;
      const visible = visibleBounds(host);
      const gap = 4;
      const availableBelow = visible.bottom - anchor.bottom - gap;
      const availableAbove = anchor.top - visible.top - gap;
      const idealHeight = Math.min(184, menu.scrollHeight + 2);
      const opensDown =
        availableBelow >= idealHeight || availableBelow >= availableAbove;
      const availableHeight = opensDown ? availableBelow : availableAbove;
      const width = Math.min(
        240,
        Math.max(0, visible.right - visible.left - 2 * gap),
      );
      const x = Math.min(
        Math.max(anchor.left, visible.left + gap),
        visible.right - width - gap,
      );

      menu.style.left = `${x - hostRect.left}px`;
      menu.style.width = `${width}px`;
      menu.style.top = opensDown
        ? `${anchor.bottom - hostRect.top + gap}px`
        : "auto";
      menu.style.bottom = opensDown
        ? "auto"
        : `${hostRect.bottom - anchor.top + gap}px`;
      menu.style.maxHeight = `${Math.max(0, Math.min(184, availableHeight))}px`;
      menu.dataset.placement = opensDown ? "bottom" : "top";
    }

    const update = () => place(menu, host);
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [commands.length, getAnchorRect]);

  useLayoutEffect(() => {
    const option = selected.current;
    const list = popup.current;
    if (!option || !list) return;
    const bounds = list.getBoundingClientRect();
    const item = option.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    if (item.bottom > bounds.bottom)
      list.scrollTop += item.bottom - bounds.bottom;
  }, [active, commands.length]);

  return (
    <div
      ref={popup}
      className="absolute z-20 overflow-y-auto overscroll-contain rounded-lg border border-base-border bg-base p-1 shadow-md"
    >
      <div id={id} role="listbox" aria-label="Доступные блоки">
        {commands.map(({ label, select }, index) => (
          <Button
            key={label}
            ref={index === active ? selected : undefined}
            id={`${id}-${index}`}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            variant="ghost"
            size="none"
            className="min-h-8 w-full justify-start rounded-md px-2 py-1 text-left text-sm whitespace-normal hover:bg-base-sunken aria-selected:bg-primary-subtitle aria-selected:text-primary"
            onPointerMove={(event) => {
              if (event.pointerType === "mouse") onHighlight(index);
            }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={select}
          >
            {label}
          </Button>
        ))}
      </div>
      {!commands.length && (
        <p className="px-3 py-2 text-sm text-dark-gray">Нет совпадений</p>
      )}
    </div>
  );
}
