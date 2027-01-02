import { z } from "zod";

const hex = /^#[0-9a-f]{6}$/i;

function luminance(color: string) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
    const start = index * 2 + 1;
    const v = parseInt(color.slice(start, start + 2), 16) / 255;
    return (
      sum + weight * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}

export function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function ink(color: string) {
  return contrast(color, "#000000") >= contrast(color, "#FFFFFF")
    ? "#000000"
    : "#FFFFFF";
}

export const labels = {
  primary: "Основной",
  background: "Фон",
};
export const keys = Object.keys(labels) as (keyof typeof labels)[];

export const colorSchema = z
  .string()
  .regex(hex, "Введите HEX, например #2563EB");
export const paletteSchema = z.object({
  primary: colorSchema,
  background: colorSchema,
  accent: colorSchema,
});
export type Palette = z.infer<typeof paletteSchema>;

// Schema v1 still requires accent. Only existing themes own a separate value.
export const defaultPalette: Palette = {
  primary: "#2563EB",
  background: "#F0F2F5",
  accent: "#2563EB",
};

export function readableColor(color: string, background: string) {
  if (contrast(color, background) >= 4.5) return color;
  // Find the smallest blend toward black or white that passes after RGB rounding.
  const target = ink(background) === "#000000" ? 0 : 255;
  const channels = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const blend = (step: number) =>
    "#" +
    channels
      .map((channel) =>
        Math.round(channel + ((target - channel) * step) / 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase();
  let low = 0;
  let high = 255;
  while (high - low > 1) {
    const step = Math.floor((low + high) / 2);
    if (contrast(blend(step), background) >= 4.5) high = step;
    else low = step;
  }
  return blend(high);
}

export function readablePalette(
  input: Palette,
  theme: { palette: Palette; is_default: boolean },
  draft?: Palette,
): Palette {
  // Merge untouched fields before adjusting either color to the final background.
  const value = (key: keyof Palette) => {
    const saved = theme.palette[key];
    if (draft && (key === "accent" || input[key] === saved))
      return colorSchema.parse(draft[key]);
    return colorSchema.safeParse(input[key]).success ? input[key] : saved;
  };
  const background = value("background");
  const primary = readableColor(value("primary"), background);
  const accent = theme.is_default && !draft ? primary : value("accent");
  return { primary, background, accent: readableColor(accent, background) };
}
