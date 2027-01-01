import { Input } from "@/src/shared/ui/input";
import { useEffect, useId, useRef, useState } from "react";
import { colorSchema, keys, labels, type Palette } from "./palette";

export function ThemeColors({
  palette,
  preview,
  onChange,
}: {
  palette: Palette;
  preview: Palette;
  onChange: (palette: Palette) => void;
}) {
  const prefix = useId();
  const fields = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<keyof Palette | null>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (!active || !fields.current?.contains(active)) return;
    for (const id of active.getAttribute("aria-describedby")?.split(" ") ?? [])
      document.getElementById(id)?.scrollIntoView({ block: "nearest" });
  }, [palette]);
  return (
    <div
      ref={fields}
      className="grid gap-3 pt-1 @min-[38rem]:grid-cols-3 [&_input]:scroll-mt-28"
      onFocusCapture={(e) => e.target.scrollIntoView({ block: "nearest" })}
    >
      {keys.map((key) => {
        const error = colorSchema.safeParse(palette[key]).error?.issues[0]
          .message;
        const description = error ? prefix + key : undefined;
        const update = (value: string) =>
          onChange({ ...palette, [key]: value.toUpperCase() });
        const color = preview[key];
        return (
          <div key={key} className="min-w-0 space-y-2">
            <div className="flex flex-wrap gap-x-2 gap-y-2">
              <label className="relative size-12 @max-[13rem]:h-[48px] @max-[13rem]:w-full shrink-0 rounded-lg border border-base-border p-1 hover:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-hover">
                <span
                  className="block size-full rounded-md border border-black/15"
                  style={{ backgroundColor: color }}
                />
                <input
                  type="color"
                  aria-label={labels[key] + " — выбрать цвет"}
                  aria-describedby={description}
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                  value={color}
                  onChange={(e) => update(e.target.value)}
                />
              </label>
              <Input
                className="flex-[1_1_7.25rem] px-[12px] [--field-label-start:8px] [--field-label-scale:1]"
                label={labels[key]}
                spellCheck={false}
                value={error || editing === key ? palette[key] : color}
                onBlur={() => setEditing(null)}
                onChange={(e) => {
                  setEditing(key);
                  update(e.target.value);
                }}
                aria-invalid={!!error}
                aria-describedby={description}
              />
            </div>
            {error && (
              <p
                id={prefix + key}
                role="alert"
                className="scroll-mb-4 text-[length:1rem] text-red"
              >
                {error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
