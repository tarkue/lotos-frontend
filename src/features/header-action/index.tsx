"use client";
import { NoticeLink } from "./ui/notice-link";

import { Menu } from "lucide-react";
import { useEffect, useRef } from "react";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Button } from "@/src/shared/ui/button";
import { LoginRedirect } from "./ui/login-redirect";
import { ProfileRedirect } from "./ui/profile-redirect";
import { HeaderLinks } from "./ui/links";

const HeaderProfileLink = () => {
  const { isAuthenticated, user } = useAuth();

  if (isAuthenticated === undefined) {
    return <Button loading variant="ghost" size="small" />;
  }

  if (isAuthenticated) {
    return (
      <>
        {user && <NoticeLink userId={user.id} />}
        <ProfileRedirect />
      </>
    );
  }

  return <LoginRedirect />;
};

export const HeaderAction = () => {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const closeOnOutsidePress = (event: PointerEvent) => {
      const details = menu.current;
      if (details?.open && !details.contains(event.target as Node)) {
        details.open = false;
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, []);

  return (
    <div className="flex items-center gap-1 md:gap-4">
      <div className="hidden min-[1160px]:block">
        <HeaderLinks />
      </div>
      <details
        ref={menu}
        className="relative min-[1160px]:hidden"
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}
      >
        <summary
          aria-label="Меню"
          className="cursor-pointer list-none rounded-lg p-2"
        >
          <Menu aria-hidden="true" />
        </summary>
        <nav
          aria-label="Основное меню"
          className="absolute right-0 top-full w-max rounded-xl border border-base-border bg-white p-2 shadow-md [&_ul]:flex-col [&_ul]:gap-1"
          onClick={(event) => {
            if ((event.target as Element).closest("a") && menu.current)
              menu.current.open = false;
          }}
        >
          <HeaderLinks />
        </nav>
      </details>
      <HeaderProfileLink />
    </div>
  );
};
