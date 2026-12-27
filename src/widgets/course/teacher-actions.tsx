"use client";
import { ChevronDown } from "lucide-react";
import { useState, useRef, useId, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { SidebarNavigation, SidebarPortal } from "@/src/shared/ui/sidebar";
import { Typography } from "@/src/shared/ui/typography";

export function TeacherCourseActions({ course }: { course: { id: number } }) {
  const pathname = usePathname();
  const { role, isLoading } = useAuth();
  if (isLoading || (role !== RoleType.TEACHER && role !== RoleType.ADMIN))
    return null;
  return <CourseNavigation courseId={course.id} pathname={pathname} />;
}

export function CourseNavigation({
  courseId,
  pathname,
}: {
  courseId: number;
  pathname: string | null;
}) {
  const root = "/catalog/courses/" + courseId;
  const settings = root + "/settings/about";
  const items = [
    [root, "О курсе"],
    ["/catalog/journal/" + courseId, "Журнал курса"],
    ["/catalog/bank/" + courseId, "Банк вопросов"],
    ["/catalog/versions/" + courseId, "Версии курса"],
    [settings, "Настройки курса"],
  ] as const;
  const current = pathname?.startsWith(root + "/settings/")
    ? settings
    : pathname;
  const navigation = (
    <SidebarNavigation label="Разделы курса" current={current} items={items} />
  );
  const section = items.find(([href]) => href === current);
  if (
    !section ||
    current === root ||
    (current === settings && pathname !== root + "/settings/theme")
  )
    return navigation;
  return (
    <SectionMenu key={current} title={section[1]}>
      {navigation}
    </SectionMenu>
  );
}

function SectionMenu({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusedLink = useRef<HTMLAnchorElement>(null);
  const id = useId();
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 985px)");
    const reset = () => setExpanded(false);
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);
  function close() {
    setExpanded(false);
    trigger.current?.focus();
  }
  return (
    <div
      className="-my-3 md:my-0"
      onFocusCapture={({ target }) => {
        if (target instanceof HTMLAnchorElement) focusedLink.current = target;
      }}
      onBlurCapture={({ target, relatedTarget, currentTarget }) => {
        // Keep the destination while a breakpoint hides the link or trigger.
        if (relatedTarget || target.getClientRects().length) {
          if (!currentTarget.contains(relatedTarget)) focusedLink.current = null;
          return;
        }
        if (trigger.current?.getClientRects().length) trigger.current.focus();
        else
          (
            focusedLink.current ??
            currentTarget.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
          )?.focus();
      }}
      onKeyDown={(event) => {
        if (expanded && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-controls={id}
        aria-expanded={expanded}
        aria-label={"Разделы курса, " + title}
        onFocus={({ currentTarget }) => {
          if (currentTarget.matches(":focus-visible"))
            currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}
        className="flex w-full min-h-11 scroll-mt-[calc(var(--header-height)+8px)] scroll-mb-[4px] items-center justify-between rounded-lg bg-primary-subtitle px-3 font-semibold text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover md:hidden"
        onClick={() => setExpanded(!expanded)}
      >
        {title}
        <ChevronDown aria-hidden className={expanded ? "rotate-180" : ""} />
      </button>
      <div
        id={id}
        className={expanded ? "mt-1 md:mt-0" : "hidden md:block"}
        onClick={(event) => {
          if (
            expanded &&
            event.target instanceof Element &&
            event.target.closest("a") &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          )
            close();
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function TeacherCourseSidebar({
  courseId,
  title,
  ready = true,
}: {
  courseId: number;
  title?: string;
  ready?: boolean;
}) {
  // The parent unmounts on access denial or a change of account or course.
  // A new page or filter only reloads the list within the same workspace.
  const [opened, setOpened] = useState(ready);
  if (ready && !opened) setOpened(true);
  if (!ready && !opened) return null;
  return (
    <SidebarPortal>
      <Typography.Subtitle className="hidden px-3 text-black md:block">
        {title || "Курс №" + courseId}
      </Typography.Subtitle>
      <TeacherCourseActions course={{ id: courseId }} />
    </SidebarPortal>
  );
}
