import { useLayoutEffect, type RefObject } from "react";

type PopupAnchor = Pick<DOMRect, "top" | "bottom" | "left"> & {
  right?: number;
};

function visibleBounds(element: HTMLElement) {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const bounds = {
    left,
    top,
    right: left + (viewport?.width ?? document.documentElement.clientWidth),
    bottom: top + (viewport?.height ?? document.documentElement.clientHeight),
  };
  for (
    let ancestor: HTMLElement | null = element;
    ancestor &&
    ancestor !== document.body &&
    ancestor !== document.documentElement;
    ancestor = ancestor.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(ancestor);
    const rect = ancestor.getBoundingClientRect();
    if (/auto|scroll|hidden|clip/.test(overflowX)) {
      bounds.left = Math.max(bounds.left, rect.left);
      bounds.right = Math.min(bounds.right, rect.right);
    }
    if (/auto|scroll|hidden|clip/.test(overflowY)) {
      bounds.top = Math.max(bounds.top, rect.top);
      bounds.bottom = Math.min(bounds.bottom, rect.bottom);
    }
  }
  return bounds;
}

export function useEditorPopupPosition(
  popup: RefObject<HTMLElement | null>,
  {
    open = true,
    getAnchorRect,
    itemCount,
    align = "start",
    preferredWidth = 240,
    maxHeight = 184,
  }: {
    open?: boolean;
    getAnchorRect?: () => PopupAnchor | undefined;
    itemCount: number;
    align?: "start" | "end";
    preferredWidth?: number;
    maxHeight?: number;
  },
) {
  useLayoutEffect(() => {
    const menu = popup.current;
    const host = menu?.parentElement;
    if (!open || !menu || !host) return;

    function place(menu: HTMLElement, host: HTMLElement) {
      const hostRect = host.getBoundingClientRect();
      const anchor = getAnchorRect?.() ?? hostRect;
      const visible = visibleBounds(host);
      const gap = 4;
      const availableBelow = visible.bottom - anchor.bottom - gap;
      const availableAbove = anchor.top - visible.top - gap;
      const idealHeight = Math.min(maxHeight, menu.scrollHeight + 2);
      const opensDown =
        availableBelow >= idealHeight || availableBelow >= availableAbove;
      const availableHeight = opensDown ? availableBelow : availableAbove;
      const width = Math.min(
        preferredWidth,
        Math.max(0, visible.right - visible.left - 2 * gap),
      );
      const anchorX =
        align === "end" && anchor.right !== undefined
          ? anchor.right - width
          : anchor.left;
      const x = Math.min(
        Math.max(anchorX, visible.left + gap),
        visible.right - width - gap,
      );

      menu.style.left = `${x - hostRect.left}px`;
      menu.style.width = `${width}px`;
      menu.style.top = opensDown
        ? `${anchor.bottom - hostRect.top + gap}px`
        : "auto";
      menu.style.bottom = opensDown
        ? "auto"
        : `${hostRect.bottom - anchor.top + gap}px`;
      menu.style.maxHeight = `${Math.max(0, Math.min(maxHeight, availableHeight))}px`;
      menu.dataset.placement = opensDown ? "bottom" : "top";
    }

    const update = () => place(menu, host);
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [popup, open, getAnchorRect, itemCount, align, preferredWidth, maxHeight]);
}
