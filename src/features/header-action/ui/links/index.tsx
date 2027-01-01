"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Menu } from "lucide-react";
import Link from "next/link";
import { RoleType } from "@/src/shared/api/exports";
import { cn } from "@/src/shared/libs/utils";
import { Button, buttonVariants } from "@/src/shared/ui/button";
import { RoleLinksMap } from "./models";

export function HeaderNavigation({
  pathname,
  role,
}: {
  pathname: string;
  role?: RoleType;
}) {
  const desktopNav = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const open = menuPath === pathname;
  useEffect(() => {
    const desktop = new ResizeObserver(() => {
      if (desktopNav.current?.getClientRects().length)
        setMenuPath(null);
    });
    const close = (event: Event) => {
      if (
        menu.current &&
        !menu.current.contains(
          event.target instanceof Node ? event.target : null,
        )
      )
        setMenuPath(null);
    };
    if (desktopNav.current) desktop.observe(desktopNav.current);
    document.addEventListener("pointerdown", close);
    return () => {
      desktop.disconnect();
      document.removeEventListener("pointerdown", close);
    };
  }, []);
  const links = (
    role
      ? (RoleLinksMap[role] ?? RoleLinksMap.unauthorized)
      : RoleLinksMap.unauthorized
  ).map(({ label, href }) => (
    <Link
      key={href}
      href={href}
      aria-current={
        pathname === href
          ? "page"
          : pathname.startsWith(href + "/")
            ? "location"
            : undefined
      }
      className={cn(
        buttonVariants({ variant: "ghost", size: "small" }),
        "min-h-11 justify-start font-semibold aria-[current]:text-primary-hover",
      )}
    >
      {label}
    </Link>
  ));
  return (
    <div
      className="min-w-0 max-[1160px]:shrink-0"
      onBlurCapture={(event) => {
        // When CSS hides the focused navigation, move focus to its visible equivalent.
        if (event.relatedTarget || event.target.getClientRects().length) return;
        const nav = desktopNav.current;
        if (nav?.getClientRects().length) {
          const href = event.target.getAttribute("href");
          const links = Array.from(nav.querySelectorAll("a"));
          (
            links.find((link) => link.getAttribute("href") === href) ?? links[0]
          )?.focus();
        } else if (nav?.contains(event.target))
          trigger.current?.focus();
      }}
    >
      {/* At 16px, 68rem leaves room at 1160px for two 24px insets and a scrollbar.
          A container query also tracks changes to the root font size. */}
      <nav
        aria-label="Основное меню"
        ref={desktopNav}
        className="hidden min-[1160px]:@min-[68rem]/header:flex gap-1 [&>a]:min-h-[44px] [&>a]:py-[8px]"
      >
        {links}
      </nav>
      <div
        ref={menu}
        key={pathname}
        className="min-[1160px]:@min-[68rem]/header:hidden"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            setMenuPath(null);
        }}
        onKeyDown={(e) => {
          if (open && e.key === "Escape") {
            e.preventDefault();
            setMenuPath(null);
            trigger.current?.focus();
          }
        }}
      >
        <Button
          ref={trigger}
          type="button"
          variant="ghost"
          size="none"
          data-header-menu=""
          aria-label="Меню"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setMenuPath(open ? null : pathname)}
          className="size-(--header-icon-size) rounded-lg hover:bg-base-sunken"
        >
          <Menu aria-hidden />
        </Button>
        <nav
          id={id}
          hidden={!open}
          aria-label="Основное меню"
          onClick={(e) => {
            if (e.target instanceof Element && e.target.closest("a")) {
              setMenuPath(null);
              trigger.current?.focus();
            }
          }}
          className="[&[hidden]]:hidden fixed right-[12px] w-[min(20rem,100vw-24px)] top-(--header-height) rounded-xl shadow-md max-h-[calc(100dvh-var(--header-height)-12px)] overflow-y-auto border border-base-border flex flex-col gap-1 bg-white p-2 [&>a]:shrink-0 [&>a]:whitespace-normal [&>a]:wrap-anywhere"
        >
          {links}
        </nav>
      </div>
    </div>
  );
}
