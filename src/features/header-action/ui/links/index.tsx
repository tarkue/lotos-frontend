"use client";
import { useEffect, useRef } from "react";
import { Menu } from "lucide-react";
import Link from "next/link";
import { RoleType } from "@/src/shared/api/exports";
import { cn } from "@/src/shared/libs/utils";
import { buttonVariants } from "@/src/shared/ui/button";
import { RoleLinksMap } from "./models";

export function HeaderNavigation({
  pathname,
  role,
}: {
  pathname: string;
  role?: RoleType;
}) {
  const desktopNav = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const desktop = new ResizeObserver(() => {
      if (desktopNav.current?.getClientRects().length && menu.current)
        menu.current.open = false;
    });
    const close = (event: Event) => {
      if (
        menu.current &&
        !menu.current.contains(
          event.target instanceof Node ? event.target : null,
        )
      )
        menu.current.open = false;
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
        "min-h-11 justify-start hover:bg-base-raised font-semibold aria-[current]:bg-primary-subtitle aria-[current]:text-primary-hover",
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
          menu.current?.querySelector("summary")?.focus();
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
      <details
        ref={menu}
        key={pathname}
        className="min-[1160px]:@min-[68rem]/header:hidden"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            e.currentTarget.open = false;
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.currentTarget.open = false;
            e.currentTarget.querySelector("summary")?.focus();
          }
        }}
      >
        <summary
          aria-label="Меню"
          className="grid size-(--header-icon-size) cursor-pointer list-none place-items-center rounded-lg hover:bg-base-raised focus-visible:outline-primary-hover"
        >
          <Menu aria-hidden />
        </summary>
        <nav
          aria-label="Основное меню"
          onClick={(e) => {
            if ((e.target as Element).closest("a") && menu.current) {
              menu.current.open = false;
              menu.current.querySelector("summary")?.focus();
            }
          }}
          className="fixed right-[12px] w-[min(20rem,100vw-24px)] top-(--header-height) rounded-xl shadow-md max-h-[calc(100dvh-var(--header-height)-12px)] overflow-y-auto border border-base-border flex flex-col gap-1 bg-white p-2 [&>a]:shrink-0 [&>a]:whitespace-normal [&>a]:wrap-anywhere"
        >
          {links}
        </nav>
      </details>
    </div>
  );
}
