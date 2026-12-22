"use client";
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
  return (
    <SidebarNavigation
      label="Разделы курса"
      current={pathname?.startsWith(root + "/settings/") ? settings : pathname}
      items={[
        [root, "О курсе"],
        ["/catalog/journal/" + courseId, "Журнал курса"],
        ["/catalog/bank/" + courseId, "Банк вопросов"],
        ["/catalog/versions/" + courseId, "Версии курса"],
        [settings, "Настройки курса"],
      ]}
    />
  );
}

export function TeacherCourseSidebar({
  courseId,
  title,
}: {
  courseId: number;
  title?: string;
}) {
  return (
    <SidebarPortal>
      <Typography.Subtitle className="px-3 text-black">
        {title || "Курс №" + courseId}
      </Typography.Subtitle>
      <TeacherCourseActions course={{ id: courseId }} />
    </SidebarPortal>
  );
}
