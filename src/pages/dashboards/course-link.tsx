import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
export function CourseLink({
  id,
  courseId,
  className,
  children,
}: {
  id: string;
  courseId: number;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (window.history.state?.dashboardFocus !== id) return;
    const state = { ...window.history.state };
    delete state.dashboardFocus;
    window.history.replaceState(state, "");
    ref.current?.focus();
  }, [id]);
  return (
    <Link
      ref={ref}
      className={className}
      href={formatEndpoint(Endpoint.COURSE, [courseId])}
      onNavigate={() => {
        const table = document.getElementById("dashboard-periods");
        const position = table?.closest("details")?.open
          ? { left: table.scrollLeft, top: table.scrollTop }
          : null;
        window.history.replaceState(
          {
            ...window.history.state,
            dashboardFocus: id,
            dashboardPeriods: position,
          },
          "",
        );
      }}
    >
      {children}
    </Link>
  );
}
