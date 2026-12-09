import { cn } from "@/src/shared/libs/utils";
import { forwardRef } from "react";
import { IconProps } from "./props";
import { IconVariants } from "./variants";

export const Icon = forwardRef<HTMLElement, IconProps>(
  ({ size, color, glyph, className = "", style, ...props }, ref) => {
    const iconStyle: React.CSSProperties = {
      maskImage: `url(/icons/${glyph}.svg)`,
      maskPosition: "center center",
      maskRepeat: "no-repeat",
      maskSize: "contain",
      ...style,
    };

    return (
      <div>
        <i
          aria-hidden={props["aria-label"] ? undefined : true}
          {...props}
          className={cn(IconVariants({ size, color }), className)}
          style={iconStyle}
          ref={ref}
        />
      </div>
    );
  }
);
Icon.displayName = "Icon";
