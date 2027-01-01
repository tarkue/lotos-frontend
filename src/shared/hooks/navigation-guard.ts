"use client";
import { useEffect, useState } from "react";

type Destination = { href: string; source: Element | null };
const requests = new EventTarget();

// Programmatic navigation uses the same confirmation as internal links.
export function allowNavigation(href: string) {
  return requests.dispatchEvent(
    new CustomEvent<Destination>("navigate", {
      cancelable: true,
      detail: { href, source: document.activeElement },
    }),
  );
}

function restoreLinkFocus(link: HTMLAnchorElement) {
  const header = link.closest("nav")?.closest("header");
  if (!header) {
    if (link.getClientRects().length) return link.focus();
    return link
      .closest("aside")
      ?.querySelector<HTMLButtonElement>("button[aria-controls]")
      ?.focus();
  }
  const menu = header.querySelector<HTMLButtonElement>("[data-header-menu]");
  if (menu?.getClientRects().length) return menu.focus();
  Array.from(header.querySelectorAll("nav a"))
    .find(
      (item): item is HTMLAnchorElement =>
        item instanceof HTMLAnchorElement &&
        item.href === link.href &&
        !!item.getClientRects().length,
    )
    ?.focus();
}

export function useNavigationGuard(dirty: boolean, busy: boolean) {
  const [leave, setLeave] = useState<Destination | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", guard);
    const request = (event: Event) => {
      event.preventDefault();
      if (!busy) setLeave((event as CustomEvent<Destination>).detail);
    };
    const intercept = (event: MouseEvent) => {
      if (
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.target ||
        link.origin !== location.origin ||
        link.hasAttribute("download")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!busy && link.href !== location.href)
        setLeave({ href: link.href, source: link });
    };
    requests.addEventListener("navigate", request);
    document.addEventListener("click", intercept, true);
    return () => {
      window.removeEventListener("beforeunload", guard);
      requests.removeEventListener("navigate", request);
      document.removeEventListener("click", intercept, true);
    };
  }, [dirty, busy]);

  const dismiss = () => setLeave(null);
  function cancel() {
    const source = leave?.source;
    if (source instanceof HTMLAnchorElement) restoreLinkFocus(source);
    else if (source instanceof HTMLElement) source.focus();
    dismiss();
  }
  return { leave, cancel, dismiss };
}
