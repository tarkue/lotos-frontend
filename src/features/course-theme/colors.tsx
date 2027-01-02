import { ColorInput } from "@/src/shared/ui/input/color";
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
      className="grid gap-3 pt-1 @min-[26rem]:grid-cols-2 [&_input]:scroll-mt-28"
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
              <ColorInput
                label={labels[key] + " — выбрать цвет"}
                descriptionId={description}
                value={color}
                onChange={update}
              />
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
