"use client";
import { ArchivedTheme, PublishedTheme } from "@/src/features/course-theme";
import { CourseDescription, CourseProps } from "@/src/entity/course";
import { CourseAction } from "@/src/features/course-action";
import { CourseContent } from "./content";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { RoleType } from "@/src/shared/api/exports";
import { CourseNavigation, TeacherCourseSidebar } from "./teacher-actions";
import { Typography } from "@/src/shared/ui/typography";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { useAuth } from "@/src/shared/api/context/auth-context";

type OverviewProps = {
  course: Pick<CourseProps["course"], "id" | "title" | "description">;
  modules?: CourseProps["course"]["modules"];
  version?: string;
  moduleAction?: (position: number) => React.ReactNode;
  heading?: React.ReactNode;
  action?: React.ReactNode;
};
export function CourseOverview({
  course,
  modules,
  version,
  moduleAction,
  heading,
  action,
}: OverviewProps) {
  return (
    <div className="pt-9 w-full [overflow-wrap:anywhere]">
      <CourseDescription course={course} heading={heading} action={action}>
        <CourseContent
          modules={modules}
          version={version}
          moduleAction={moduleAction}
        />
      </CourseDescription>
    </div>
  );
}
type VersionProps = OverviewProps & { version: string; theme?: unknown };
export function Course(props: CourseProps | VersionProps) {
  if ("version" in props)
    return (
      <>
        <TeacherCourseSidebar
          courseId={props.course.id}
          title={props.course.title}
        />
        <CourseOverview
          course={props.course}
          modules={props.modules}
          version={props.version}
          moduleAction={props.moduleAction}
          action={props.action}
          heading={
            <ArchivedTheme title={props.course.title} theme={props.theme} />
          }
        />
      </>
    );
  return <LiveCourse course={props.course} />;
}
export function CourseSidebar({ course }: CourseProps) {
  const pathname = usePathname();
  const { role, isLoading } = useAuth();
  const canManage =
    !isLoading && role !== undefined && course.managementRole === role;
  const Action = useMemo(
    () => (course.is_enrolled ? CourseAction.ProgressBar : CourseAction.Enroll),
    [course.is_enrolled],
  );
  return (
    <>
      {canManage ? (
        <TeacherCourseSidebar courseId={course.id} title={course.title}>
          <Action course={course} />
        </TeacherCourseSidebar>
      ) : (
        <SidebarPortal>
          <div className="flex flex-col gap-1 px-3">
            <Typography.Caption className="text-light-gray">
              КУРС
            </Typography.Caption>
            <Typography.Subtitle className="text-black">
              {course.title}
            </Typography.Subtitle>
          </div>
          {!isLoading && role === RoleType.STUDENT && course.is_enrolled && (
            <CourseNavigation
              courseId={course.id}
              pathname={pathname}
              student
            />
          )}
          {course.is_enrolled ? (
            <div className="whitespace-nowrap [&_[role=progressbar]+*]:shrink-0">
              <Action course={course} />
            </div>
          ) : (
            <Action course={course} />
          )}
        </SidebarPortal>
      )}
    </>
  );
}

function LiveCourse({ course }: CourseProps) {
  const { role, isLoading } = useAuth();
  const canManage =
    !isLoading && role !== undefined && course.managementRole === role;
  return (
    <>
      <CourseSidebar course={course} />
      <CourseOverview
        course={course}
        modules={course.modules}
        action={
          canManage ? <CourseAction.AddModule course={course} /> : undefined
        }
        heading={<PublishedTheme id={course.id} title={course.title} />}
      />
    </>
  );
}

export {
  CourseNavigation,
  TeacherCourseActions,
  TeacherCourseSidebar,
} from "./teacher-actions";

export { CourseSection, useCourseReturnHref } from "./section";
