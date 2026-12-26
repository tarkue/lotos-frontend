import { useLayoutEffect, useRef } from "react";
import { Button } from "../button";
import { Select } from "../select";
import { useEditorPopupPosition } from "./popup-position";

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

export function BlockSuggestions({
  id,
  commands,
  active,
  onHighlight,
  focusActive = false,
  getAnchorRect,
}: {
  id: string;
  commands: BlockCommand[];
  active: number;
  onHighlight: (index: number) => void;
  focusActive?: boolean;
  getAnchorRect?: () => { top: number; bottom: number; left: number };
}) {
  const selected = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);

  useEditorPopupPosition(popup, {
    itemCount: commands.length,
    getAnchorRect,
  });

  useLayoutEffect(() => {
    const option = selected.current;
    const list = popup.current;
    if (!option || !list) return;
    if (focusActive) option.focus({ preventScroll: true });
    const bounds = list.getBoundingClientRect();
    const item = option.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    if (item.bottom > bounds.bottom)
      list.scrollTop += item.bottom - bounds.bottom;
  }, [active, commands.length, focusActive]);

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
            className="min-h-8 any-pointer-coarse:min-h-11 w-full justify-start rounded-md px-2 py-1 text-left text-sm whitespace-normal hover:bg-base-sunken aria-selected:bg-primary-subtitle aria-selected:text-primary"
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
