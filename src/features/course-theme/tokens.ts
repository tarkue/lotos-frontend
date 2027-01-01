import { contrast, ink, readableColor, type Palette } from "./palette";

function mix(from: string, to: string, amount: number) {
  return (
    "#" +
    [1, 3, 5]
      .map((offset) => {
        const channel = (hex: string) =>
          parseInt(hex.slice(offset, offset + 2), 16);
        return Math.round(channel(from) * (1 - amount) + channel(to) * amount)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

export function courseTokens({ background, primary, accent }: Palette) {
  const foreground = ink(background);
  const paper = foreground === "#000000" ? "#FFFFFF" : "#000000";
  const surface = mix(mix(background, paper, 0.62), primary, 0.035);
  // Keep all surfaces on the same side of the contrast threshold, even
  // when a saturated accent is combined with a mid-tone background.
  function tint(color: string, amount: number) {
    const candidate = mix(surface, color, amount);
    return ink(candidate) === foreground ? candidate : surface;
  }
  const raised = tint(primary, 0.06);
  const sunken = tint(accent, 0.12);
  const selected = tint(primary, 0.16);
  const disabled = tint(foreground, 0.12);
  const error = tint("#E34040", 0.1);
  const success = tint("#23AA62", 0.1);
  const warning = tint("#F2A300", 0.12);
  const surfaces = [
    background,
    surface,
    raised,
    sunken,
    selected,
    disabled,
    error,
    success,
    warning,
  ];
  const worst = surfaces.reduce((a, b) =>
    contrast(a, foreground) < contrast(b, foreground) ? a : b,
  );
  // Near middle gray both black and white can pass against one surface.
  // Choose the polarity that also works on the cards and filled controls.
  const text = (color: string) => {
    const value = readableColor(color, worst);
    return contrast(value, paper) >= 4.5 ? value : foreground;
  };
  const brand = text(primary);
  const highlight = text(accent);
  const muted = text(mix(foreground, surface, 0.34));
  const danger = text("#CA3030");
  return {
    "base-gray": background,
    base: surface,
    white: surface,
    black: text(mix(foreground, background, 0.14)),
    "base-raised": raised,
    "base-sunken": sunken,
    "base-border": mix(surface, highlight, 0.38),
    "field-disabled": raised,
    "border-disabled": disabled,
    "dark-gray": muted,
    "base-dark-gray": muted,
    "light-gray": muted,
    "gray-700": muted,
    "primary-subtitle": selected,
    primary: brand,
    "primary-hover": text(mix(brand, foreground, 0.18)),
    "primary-pressed": text(mix(brand, foreground, 0.36)),
    link: highlight,
    "course-accent": highlight,
    "course-on-fill": paper,
    "course-scheme": paper === "#FFFFFF" ? "light" : "dark",
    "status-success": success,
    "status-warning": warning,
    "status-error": error,
    green: text("#15803D"),
    yellow: text("#92400E"),
    red: danger,
    danger,
    "danger-hover": mix(danger, foreground, 0.18),
    "danger-pressed": mix(danger, foreground, 0.36),
  };
}
