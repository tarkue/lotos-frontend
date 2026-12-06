import { useId, useState } from "react";
import { Button } from "../button";
import { Input } from "../input";
import { Label } from "../label";
import { Icon } from "../icon";

export function BlockPicker({
  commands,
  onClose,
}: {
  commands: { label: string; select: () => void }[];
  onClose: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const matching = commands.filter(({ label }) =>
    label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div
      className="space-y-3 rounded-xl border border-base-border bg-base p-3"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>Тип блока</Label>
        <Button
          type="button"
          variant="ghost"
          size="small"
          aria-label="Закрыть список блоков"
          onClick={onClose}
        >
          <Icon glyph="close" color="dark-gray" size="16" />
        </Button>
      </div>
      <Input
        autoFocus
        id={id}
        placeholder="Найти блок"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!event.nativeEvent.isComposing) matching[0]?.select();
          }
        }}
      />
      <div className="grid max-h-48 grid-cols-1 gap-1 overflow-y-auto overscroll-contain sm:grid-cols-2">
        {matching.map(({ label, select }) => (
          <Button
            key={label}
            type="button"
            variant="muted"
            size="small"
            className="justify-start rounded-lg whitespace-normal text-left"
            onClick={select}
          >
            {label}
          </Button>
        ))}
        {!matching.length && (
          <p className="text-sm text-dark-gray">Ничего не найдено</p>
        )}
      </div>
    </div>
  );
}
