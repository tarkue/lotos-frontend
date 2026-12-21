"use client";
import { CourseProps } from "@/src/entity/course";
import { CourseAction } from "@/src/features/course-action";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import Link from "next/link";

export const TeacherCourseActions: React.FC<CourseProps> = ({ course }) => {
  const { role } = useAuth();
  if (role !== RoleType.TEACHER && role !== RoleType.ADMIN) {
    return <></>;
  }
  return (
    <div className="flex w-full justify-between flex-col gap-3">
      <CourseAction.OpenAbout course={course} />
      {(role === RoleType.ADMIN || course.is_enrolled !== false) && (
        <Link
          href={`/catalog/journal/${course.id}`}
          className="rounded-lg px-3 py-3 text-center font-semibold text-dark-gray hover:bg-base-raised md:text-left"
        >
          Журнал курса
        </Link>
      )}
      {(role === RoleType.ADMIN || course.is_enrolled !== false) && (
        <Link
          href={`/catalog/versions/${course.id}`}
          className="rounded-lg px-3 py-3 text-center font-semibold text-dark-gray hover:bg-base-raised md:text-left"
        >
          Версии курса
        </Link>
      )}
      <CourseAction.OpenSettings course={course} />
    </div>
  );
};
