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
      // Keep the entry for Forward → Back, but ignore it after a full reload.
      const target = window.history.state?.courseCardFocus;
      if (
        target?.href !== href ||
        target.catalog !== window.location.href ||
        target.timeOrigin !== performance.timeOrigin
      )
        return;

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
              courseCardFocus: {
                href,
                catalog: window.location.href,
                timeOrigin: performance.timeOrigin,
              },
            },
            "",
          );
        }}
      />
    );
  },
);
