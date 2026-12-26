"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

export function NotFoundLink({ className }: { className: string }) {
  const link = useRef<HTMLAnchorElement>(null);
  // Next replaces the server error document on first commit. Only continue
  // keyboard focus from the equivalent link in that document.
  const [hadFocus] = useState(
    () =>
      typeof document !== "undefined" &&
      document.activeElement?.hasAttribute("data-settings-404-exit"),
  );

  useLayoutEffect(() => {
    if (hadFocus && document.activeElement === document.body) {
      link.current?.focus();
    }
  }, [hadFocus]);

  return (
    <Link ref={link} href={Endpoint.ALL_COURSES} className={className}>
      В каталог курсов
    </Link>
  );
}
