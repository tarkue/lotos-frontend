"use client";

import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import { isAxiosError } from "axios";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import {
  sectionQuery,
  courseHref,
  courseVersion,
  SectionContext,
} from "@/src/entity/course-version";
import { PublishedCourse, SnapshotColors } from "@/src/features/course-theme";

type Props = { course: number; children: React.ReactNode; editor?: boolean };

// A section may deny access after the selected snapshot has loaded.
export function useCourseReturnHref(course: number) {
  const params = useSearchParams();
  const { user, role } = useAuth();
  const root = "/catalog/courses/" + course;
  if (!user || (role !== RoleType.ADMIN && role !== RoleType.TEACHER))
    return root;
  return courseHref(root, params, courseVersion(params));
}

export function CourseSection({ course, children, editor }: Props) {
  const params = useSearchParams();
  const pathname = usePathname();
  const { user, role, isLoading } = useAuth();
  const selected = courseVersion(params);
  const manager = role === RoleType.ADMIN || role === RoleType.TEACHER;
  const requested = params?.has("version");
  if (
    !requested ||
    (!isLoading &&
      !manager &&
      pathname === "/catalog/courses/" + course + "/announcements")
  )
    return (
      <PublishedCourse id={course} editor={editor}>
        {children}
      </PublishedCourse>
    );
  if (isLoading) return <p role="status">Проверяем доступ…</p>;
  const current = courseHref(
    pathname ?? "/catalog/courses/" + course,
    params,
    undefined,
  );
  if (!user || !manager || !selected) return <Unavailable href={current} />;
  return (
    <SelectedSection
      key={[user.id, role, course, selected].join(":")}
      course={course}
      user={user.id}
      version={selected}
      current={current}
      editor={editor}
    >
      {children}
    </SelectedSection>
  );
}

function Unavailable({ href }: { href: string }) {
  return (
    <div role="alert" className="py-4">
      Версия недоступна.{" "}
      <Link className="text-primary-hover underline" href={href}>
        Открыть текущий курс
      </Link>
    </div>
  );
}

function SelectedSection({
  course,
  user,
  version,
  current,
  editor,
  children,
}: Props & { user: number; version: string; current: string }) {
  const params = useSearchParams();
  const query = useQuery(sectionQuery(user, course, version));
  if (query.isPending)
    return (
      <>
        <SnapshotColors course={course} version={version} pending />
        <p role="status">Загружаем версию…</p>
      </>
    );
  if (
    version === "draft" &&
    isAxiosError(query.error) &&
    query.error.response?.status === 404 &&
    query.error.response.data?.detail === "Open a course draft first"
  )
    return (
      <div role="status" className="py-4">
        Черновик ещё не создан.{" "}
        <Link
          className="text-primary-hover underline"
          href={courseHref("/catalog/courses/" + course, params, "draft")}
        >
          Открыть подготовку черновика
        </Link>
      </div>
    );
  if (query.isError) return <Unavailable href={current} />;
  return (
    <SectionContext.Provider value={query.data}>
      <SnapshotColors
        course={course}
        version={version}
        editor={editor && !!query.data.draft}
        theme={query.data.content.theme}
      />
      {children}
    </SectionContext.Provider>
  );
}
