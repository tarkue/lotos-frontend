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

function actionColors(primary: string, foreground: string, background: string) {
  const hover = mix(primary, foreground, 0.18);
  const opposite = foreground === "#000000" ? "#FFFFFF" : "#000000";
  // Near black or white, reverse direction within the readable range.
  if (contrast(primary, hover) < 1.2) {
    const pressed = readableColor(mix(primary, opposite, 0.28), background);
    if (contrast(primary, pressed) >= 1.5)
      return {
        primary,
        "primary-hover": mix(primary, pressed, 0.5),
        "primary-pressed": pressed,
      };
  }
  return {
    primary,
    "primary-hover": hover,
    "primary-pressed": mix(primary, foreground, 0.36),
  };
}

export function courseTokens({
  background,
  primary,
  accent,
}: Palette): Record<string, string> {
  // Older servers also persisted this exact preset for logo-only themes.
  if (
    background.toUpperCase() === "#FFFFFF" &&
    primary.toUpperCase() === "#1D4ED8" &&
    accent.toUpperCase() === "#7E22CE"
  )
    return {};

  // Keep native surfaces and states wherever the standard captions are readable.
  if (contrast(background, "#5C5C5C") >= 4.5) {
    const overrides: Record<string, string> = {};
    if (background.toUpperCase() !== defaultPalette.background)
      overrides["base-gray"] = background;
    const action = readableColor(primary, background);
    if (action.toUpperCase() !== defaultPalette.primary)
      Object.assign(overrides, actionColors(action, "#000000", background));
    return overrides;
  }

  const foreground = ink(background);
  const paper = foreground === "#000000" ? "#FFFFFF" : "#000000";
  const scheme = {
    "course-on-fill": paper,
    "course-scheme": paper === "#FFFFFF" ? "light" : "dark",
  };
  const surface = mix(background, paper, 0.62);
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
  const action = text(primary);
  const actions = {
    ...scheme,
    "primary-subtitle": selected,
    ...actionColors(action, foreground, worst),
    link: action,
  };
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
