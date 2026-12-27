"use client";

import { ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

function lessonLink(event: MouseEvent<HTMLDivElement>) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !(event.target instanceof Element)
  )
    return null;
  return event.target.closest<HTMLAnchorElement>('a[href$="#lesson-heading"]');
}

export function ModuleSidebarContent({ children }: { children: ReactNode }) {
  return (
    <div
      className="contents"
      onClickCapture={(event) => {
        const link = lessonLink(event);
        if (link?.getAttribute("aria-current") !== "page") return;
        const heading = document.getElementById("lesson-heading");
        if (!heading) return;
        // The current material won't remount. Keep its draft and focus the heading in place.
        event.preventDefault();
        if (location.hash !== link.hash)
          window.history.replaceState(window.history.state, "", link.hash);
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        // Let the mobile list collapse before positioning the heading.
        requestAnimationFrame(() => {
          if (document.activeElement === heading)
            heading.scrollIntoView({ block: "start", behavior: "instant" });
        });
      }}
      onFocusCapture={({ target, currentTarget }) => {
        // Reverse tabbing can put a control inside the viewport but behind the fixed header.
        if (
          !currentTarget.contains(target) ||
          !target.matches(":focus-visible")
        )
          return;
        const header = document.querySelector("header");
        if (!header) return;
        const top = target.getBoundingClientRect().top;
        const boundary = header.getBoundingClientRect().bottom;
        if (top < boundary + 4)
          target.scrollIntoView({ block: "center", behavior: "instant" });
      }}
    >
      {children}
    </div>
  );
}

export function ModuleOutline({
  back,
  heading,
  caption,
  currentTitle,
  title,
  children,
}: {
  back: ReactNode;
  heading: ReactNode;
  caption: string;
  currentTitle?: string;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 985px)");
    const reset = () => setOpen(false);
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      className="min-w-0 md:contents"
      onBlurCapture={({ target, relatedTarget }) => {
        // Resizing can hide the keyboard target without focusing another element.
        if (relatedTarget || target.getClientRects().length) return;
        if (trigger.current?.getClientRects().length) trigger.current.focus();
        else
          panel.current
            ?.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
            ?.focus();
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className="flex gap-2 p-2 bg-base-gray rounded-xl items-center">
        {back}
        <div className="hidden md:contents">{heading}</div>
        <button
          ref={trigger}
          type="button"
          aria-controls={id}
          aria-expanded={open}
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-between gap-1 rounded-lg text-left text-primary-hover hover:bg-base-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover md:hidden"
          onClick={() => setOpen(!open)}
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="sr-only">Содержание модуля. </span>
            <span className="block text-sm text-dark-gray">{caption}</span>
            <span className="block font-semibold">{title}</span>
            {currentTitle && (
              <span className="sr-only">. Текущий урок — {currentTitle}</span>
            )}
          </span>
          <ChevronDown
            aria-hidden
            size={18}
            className={open ? "shrink-0 rotate-180" : "shrink-0"}
          />
        </button>
      </div>
      <div
        ref={panel}
        id={id}
        className={open ? "mt-3 md:contents" : "hidden md:contents"}
        onClick={(event) => {
          if (open && lessonLink(event)) setOpen(false);
        }}
      >
        {children}
      </div>
    </div>
  );
}
