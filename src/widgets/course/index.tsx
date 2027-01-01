"use client";
import { PublishedTheme } from "@/src/features/course-theme";
import { CourseDescription, CourseProps } from "@/src/entity/course";
import { CourseAction } from "@/src/features/course-action";
import { useMemo } from "react";
import { TeacherCourseSidebar } from "./teacher-actions";
import { Typography } from "@/src/shared/ui/typography";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { useAuth } from "@/src/shared/api/context/auth-context";

export const Course = ({ course }: CourseProps) => {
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
          <Action course={course} />
        </SidebarPortal>
      )}
      <div className="pt-9 w-full">
        <CourseDescription
          course={course}
          action={canManage ? CourseAction.AddModule : undefined}
          heading={<PublishedTheme id={course.id} title={course.title} />}
        />
      </div>
    </>
  );
};

export {
  CourseNavigation,
  TeacherCourseActions,
  TeacherCourseSidebar,
} from "./teacher-actions";
