"use client";
import { ArchivedTheme, PublishedTheme } from "@/src/features/course-theme";
import { CourseDescription, CourseProps } from "@/src/entity/course";
import { CourseAction } from "@/src/features/course-action";
import type { InlineModule } from "@/src/entity/module";
import { CourseContent } from "./content";
import { TeacherCourseSidebar } from "./teacher-actions";
import { Typography } from "@/src/shared/ui/typography";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { useAuth } from "@/src/shared/api/context/auth-context";

type OverviewProps = {
  course: Pick<CourseProps["course"], "id" | "title" | "description">;
  modules?: CourseProps["course"]["modules"] | InlineModule[];
  heading?: React.ReactNode;
  action?: React.ReactNode;
};
export function CourseOverview({
  course,
  modules,
  heading,
  action,
}: OverviewProps) {
  return (
    <div className="pt-9 w-full [overflow-wrap:anywhere]">
      <CourseDescription course={course} heading={heading} action={action}>
        <CourseContent modules={modules} />
      </CourseDescription>
    </div>
  );
}
type ArchiveProps = {
  course: OverviewProps["course"];
  archive: InlineModule[];
  theme?: unknown;
};
export function Course(props: CourseProps | ArchiveProps) {
  if ("archive" in props)
    return (
      <>
        <TeacherCourseSidebar
          courseId={props.course.id}
          title={props.course.title}
        />
        <CourseOverview
          course={props.course}
          modules={props.archive}
          heading={
            <ArchivedTheme title={props.course.title} theme={props.theme} />
          }
        />
      </>
    );
  return <LiveCourse course={props.course} />;
}
function LiveCourse({ course }: CourseProps) {
  const { role, isLoading } = useAuth();
  const canManage =
    !isLoading && role !== undefined && course.managementRole === role;
  const Action = course.is_enrolled
    ? CourseAction.ProgressBar
    : CourseAction.Enroll;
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
          <Action course={course} />
        </SidebarPortal>
      )}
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
