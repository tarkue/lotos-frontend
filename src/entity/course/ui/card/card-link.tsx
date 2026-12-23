"use client";

import Link from "next/link";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type HTMLAttributes,
} from "react";

type Props = HTMLAttributes<HTMLAnchorElement> & { href: string };

export const CourseCardLink = forwardRef<HTMLAnchorElement, Props>(
  function CourseCardLink({ href, ...props }, ref) {
    const link = useRef<HTMLAnchorElement>(null);
    useImperativeHandle(ref, () => link.current!, []);

    useEffect(() => {
      const state = window.history.state;
      const target = state?.courseCardFocus;
      if (target?.href !== href || target.catalog !== window.location.href)
        return;

      const next = { ...state };
      delete next.courseCardFocus;
      window.history.replaceState(next, "");
      if (document.activeElement === document.body) link.current?.focus();
    }, [href]);

    return (
      <Link
        {...props}
        ref={link}
        href={href}
        onNavigate={() => {
          // Mark only the originating history entry, leaving Next's state intact.
          window.history.replaceState(
            {
              ...window.history.state,
              courseCardFocus: { href, catalog: window.location.href },
            },
            "",
          );
        }}
      />
    );
  },
);
