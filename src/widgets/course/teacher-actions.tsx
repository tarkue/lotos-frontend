"use client";
import {
  courseHref,
  courseVersion,
  useSectionVersion,
  isVersionLesson,
} from "@/src/entity/course-version";
import { Button } from "@/src/shared/ui/button";
import { CourseVersionPicker } from "@/src/features/course-version-picker";
import { ChevronDown } from "lucide-react";
import { useState, useRef, useId, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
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
  student = false,
}: {
  student?: boolean;
  courseId: number;
  pathname: string | null;
}) {
  const root = "/catalog/courses/" + courseId;
  const params = useSearchParams();
  const version = student
    ? undefined
    : params?.get("version") === "new"
      ? "draft"
      : courseVersion(params);
  const href = (path: string) => courseHref(path, params, version);
  const overview = href(root);
  const settings = root + "/settings/about";
  const shared = [
    [overview, "О курсе"],
    [href(root + "/announcements"), "Объявления"],
  ] as const;
  const items = student
    ? shared
    : ([
        ...shared,
        [href("/catalog/journal/" + courseId), "Журнал курса"],
        [href("/catalog/bank/" + courseId), "Банк вопросов"],
        [href(settings), "Настройки курса"],
      ] as const);
  const current = href(
    pathname === root + "/settings" || pathname?.startsWith(root + "/settings/")
      ? settings
      : (pathname ?? root),
  );
  const navigation = (
    <SidebarNavigation label="Разделы курса" current={current} items={items} />
  );
  const section = items.find(([href]) => href === current);
  if (!section) return navigation;
  return <SectionMenu title={section[1]}>{navigation}</SectionMenu>;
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
      className="min-w-0"
      onFocusCapture={({ target }) => {
        if (target instanceof HTMLAnchorElement) focusedLink.current = target;
      }}
      onBlurCapture={({ target, relatedTarget, currentTarget }) => {
        // Keep the destination while a breakpoint hides the link or trigger.
        if (relatedTarget || target.getClientRects().length) {
          if (!currentTarget.contains(relatedTarget))
            focusedLink.current = null;
          return;
        }
        if (trigger.current?.getClientRects().length) trigger.current.focus();
        else
          (
            focusedLink.current ??
            currentTarget.querySelector<HTMLAnchorElement>(
              'a[aria-current="page"]',
            )
          )?.focus();
      }}
      onKeyDown={(event) => {
        if (expanded && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <Button
        variant="plain"
        size="none"
        type="button"
        ref={trigger}
        aria-controls={id}
        aria-expanded={expanded}
        aria-label={"Разделы курса, " + title}
        onFocus={({ currentTarget }) => {
          if (currentTarget.matches(":focus-visible"))
            currentTarget.scrollIntoView({
              block: "nearest",
              inline: "nearest",
            });
        }}
        className="flex w-full min-h-11 scroll-mt-[calc(var(--header-height)+8px)] scroll-mb-[4px] items-center justify-between rounded-lg bg-primary-subtitle px-3 font-semibold text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover md:hidden"
        onClick={() => setExpanded(!expanded)}
      >
        {title}
        <ChevronDown aria-hidden className={expanded ? "rotate-180" : ""} />
      </Button>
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

type CoursePanelProps = {
  courseId: number;
  title?: string;
  ready?: boolean;
  children?: React.ReactNode;
};

function CoursePanel({
  courseId,
  title,
  ready = true,
  children,
  versionTitle,
}: CoursePanelProps & { versionTitle?: string }) {
  // Only the live course title can be reused in the journal and question bank.
  const [currentTitle, setCurrentTitle] = useState(title);
  const [opened, setOpened] = useState(ready);
  if (title && title !== currentTitle) setCurrentTitle(title);
  if (ready && !opened) setOpened(true);
  const heading = versionTitle || currentTitle || "Курс №" + courseId;
  return (
    <>
      <div className="-my-1 flex min-w-0 flex-col gap-2 md:contents">
        <Typography.Subtitle
          title={heading}
          className="px-1 text-black max-md:line-clamp-2 max-md:text-[16px] max-md:leading-5 md:px-3"
        >
          {heading}
        </Typography.Subtitle>
        {opened && <CourseVersionPicker courseId={courseId} />}
        <TeacherCourseActions course={{ id: courseId }} />
      </div>
      {children}
    </>
  );
}

export function TeacherCourseSidebar({ title, ...props }: CoursePanelProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const section = useSectionVersion(props.courseId);
  const root = "/catalog/courses/" + props.courseId;
  const version =
    (pathname === root || isVersionLesson(pathname, root)) &&
    params?.has("version");
  const { user, role, isLoading } = useAuth();
  if (
    isLoading ||
    !user ||
    (role !== RoleType.TEACHER && role !== RoleType.ADMIN)
  )
    return null;
  return (
    <SidebarPortal>
      <CoursePanel
        key={`${user.id}:${role}:${props.courseId}`}
        {...props}
        title={version || section ? undefined : title}
        versionTitle={section?.content.title ?? (version ? title : undefined)}
      />
    </SidebarPortal>
  );
}
