export type Palette = Record<"primary" | "background" | "accent", string>;
export const hex = /^#[0-9a-f]{6}$/i;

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
