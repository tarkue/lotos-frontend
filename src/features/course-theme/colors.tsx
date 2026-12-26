import { Input } from "@/src/shared/ui/input";
import { colorError, hex, keys, labels, type Palette } from "./palette";

function revealError(message: HTMLParagraphElement | null) {
  if (message?.parentElement?.contains(document.activeElement))
    message.scrollIntoView({ block: "nearest" });
}

export function ThemeColors({
  palette,
  fallback,
  onChange,
}: {
  palette: Palette;
  fallback: Palette;
  onChange: (palette: Palette) => void;
}) {
  return (
    <div className="grid gap-5 pt-1 sm-2:grid-cols-3">
      {keys.map((key) => {
        const error = colorError(palette, key);
        const update = (value: string) =>
          onChange({ ...palette, [key]: value.toUpperCase() });
        const color = hex.test(palette[key]) ? palette[key] : fallback[key];
        return (
          <div key={key} className="min-w-0 space-y-2">
            <div className="flex gap-2">
              <label className="relative size-12 shrink-0 rounded-lg border border-base-border p-1 hover:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-hover">
                <span
                  className="block size-full rounded-md border border-black/15"
                  style={{ backgroundColor: color }}
                />
                <input
                  type="color"
                  aria-label={labels[key] + " — выбрать цвет"}
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                  value={color}
                  onChange={(e) => update(e.target.value)}
                />
              </label>
              <Input
                className="flex-1"
                label={labels[key]}
                spellCheck={false}
                value={palette[key]}
                onChange={(e) => update(e.target.value)}
                aria-invalid={!!error}
                aria-describedby={error ? key + "-error" : undefined}
              />
            </div>
            {error && (
              <p
                key={hex.test(palette[key]) ? "contrast" : "format"}
                ref={revealError}
                id={key + "-error"}
                role="alert"
                className="scroll-mb-4 text-sm text-red"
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
