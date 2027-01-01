import type { CSSProperties, ReactNode } from "react";

export interface LabelSurfaceProps {
  /** Цвет за рамкой поля. По умолчанию наследуется от ближайшей поверхности. */
  labelSurface?: string;
}

export function FloatingLabel({
  htmlFor,
  labelSurface,
  children,
}: LabelSurfaceProps & { htmlFor: string; children: ReactNode }) {
  return (
    <label
      className="text-field-label truncate"
      htmlFor={htmlFor}
      style={{ "--field-surface": labelSurface } as CSSProperties}
    >
      {children}
    </label>
  );
}
