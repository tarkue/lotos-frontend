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

export function BlockSuggestions({
  id,
  commands,
  active,
  onHighlight,
}: {
  id: string;
  commands: BlockCommand[];
  active: number;
  onHighlight: (index: number) => void;
}) {
  const selected = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const option = selected.current;
    const list = option?.parentElement;
    if (!option || !list) return;
    const bounds = list.getBoundingClientRect();
    const item = option.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    if (item.bottom > bounds.bottom)
      list.scrollTop += item.bottom - bounds.bottom;
  }, [active]);

  return (
    <div className="absolute top-full left-0 z-20 mt-1 w-60 max-w-full rounded-lg border border-base-border bg-base p-1 shadow-md">
      <div
        id={id}
        role="listbox"
        aria-label="Доступные блоки"
        className="max-h-44 overflow-y-auto overscroll-contain"
      >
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
