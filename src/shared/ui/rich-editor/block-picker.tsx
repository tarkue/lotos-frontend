import { useLayoutEffect, useRef } from "react";
import { cn } from "@/src/shared/libs/utils";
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
}: {
  id: string;
  commands: BlockCommand[];
  active: number;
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
    <div className="absolute top-full left-0 z-20 mt-1 w-72 max-w-full rounded-xl border border-base-border bg-base p-1 shadow-md">
      <div
        id={id}
        role="listbox"
        aria-label="Доступные блоки"
        className="max-h-44 space-y-1 overflow-y-auto overscroll-contain"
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
            size="small"
            className={cn(
              "w-full justify-start rounded-lg px-3 text-left whitespace-normal hover:bg-base-raised",
              index === active && "bg-base-sunken",
            )}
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
