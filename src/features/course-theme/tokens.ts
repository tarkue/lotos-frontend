import {
  contrast,
  defaultPalette,
  ink,
  readableColor,
  type Palette,
} from "./palette";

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

export function courseTokens({
  background,
  primary,
}: Palette): Record<string, string> {
  const foreground = ink(background);
  const paper = foreground === "#000000" ? "#FFFFFF" : "#000000";
  const scheme = {
    "course-on-fill": paper,
    "course-scheme": paper === "#FFFFFF" ? "light" : "dark",
  };
  // Inherit the design system, including its exact hover and pressed colors.
  const standard = background.toUpperCase() === defaultPalette.background;
  if (standard && primary.toUpperCase() === defaultPalette.primary)
    return scheme;
  // White and near-white canvases have no room for a lighter card.
  // Keep the chosen canvas intact and shade the surfaces instead.
  const shade = paper === "#FFFFFF" && contrast(background, paper) < 1.1;
  const surface = standard
    ? paper
    : shade
      ? mix(background, foreground, 0.06)
      : mix(background, paper, 0.62);
  // Keep all surfaces on the same side of the contrast threshold, even
  // when a saturated color is combined with a mid-tone background.
  function tint(color: string, amount: number) {
    const candidate = mix(surface, color, amount);
    return ink(candidate) === foreground ? candidate : surface;
  }
  const raised = tint(foreground, 0.04);
  const sunken = tint(foreground, 0.08);
  const selected = tint(primary, 0.08);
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
  const action = standard ? readableColor(primary, background) : brand;
  const actions = {
    ...scheme,
    "primary-subtitle": selected,
    primary: action,
    "primary-hover": mix(action, foreground, 0.18),
    "primary-pressed": mix(action, foreground, 0.36),
    link: action,
  };
  if (standard) return actions;
  const muted = text(mix(foreground, surface, 0.34));

  return {
    ...actions,
    "base-gray": background,
    base: surface,
    white: surface,
    black: text(paper === "#FFFFFF" ? "#2A2A2A" : "#FFFFFF"),
    "base-raised": raised,
    "base-sunken": sunken,
    "base-border": mix(surface, foreground, 0.18),
    "course-field": shade ? paper : surface,
    "field-disabled": raised,
    "border-disabled": disabled,
    "dark-gray": muted,
    "base-dark-gray": muted,
    "light-gray": muted,
    "gray-700": muted,
    "status-success": success,
    "status-warning": warning,
    "status-error": error,
    green: text("#15803D"),
    yellow: text("#92400E"),
    red: text("#951818"),
  };
}
