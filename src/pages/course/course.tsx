import { api } from "@/src/shared/api";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { roleSwitcher } from "@/src/shared/libs/role-switcher";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Course } from "@/src/widgets/course";
import { cookies } from "next/headers";
import { SettingsNotFound as CourseNotFound } from "./settings/not-found";

const defaultFunc = async <T,>(
  role: string | undefined,
  courseId: number,
  func: () => T,
) => {
  try {
    return await func();
  } catch {
    const course =
      role == RoleType.STUDENT.toString()
        ? await sfwr(api.student.getCoursePublicInfo, courseId)
        : await api.course.getCoursePublicInfo(courseId);

    // The student detail endpoint distinguishes old approvals from active enrollment.
    if (role !== RoleType.STUDENT.toString()) course.is_enrolled = false;
    course.modules = [];
    return course;
  }
};

export async function fetchCourse(slug: string) {
  const cookieStore = await cookies();

  if (!Number.isInteger(Number.parseInt(slug))) {
    return null;
  }

  const courseId = Number.parseInt(slug);
  const role = cookieStore.get("role")?.value;

  const managed = (managementRole: RoleType.TEACHER | RoleType.ADMIN) =>
    defaultFunc(role, courseId, async () => ({
      ...(await sfwr(api.teacher.getCourse, courseId)),
      managementRole,
    }));
  try {
    return await roleSwitcher(role, {
      student: async () =>
        await defaultFunc(role, courseId, async () => {
          const course = await sfwr(api.student.getEnrolledCourse, courseId);
          course.is_enrolled = true;

          return course;
        }),
      teacher: () => managed(RoleType.TEACHER),
      admin: () => managed(RoleType.ADMIN),
      unauthorized: async () => {
        const course = await api.course.getCoursePublicInfo(courseId);
        course.is_enrolled = false;
        course.modules = [];
        return course;
      },
    });
  } catch {
    return null;
  }
}

export default async function CoursePage({ slug }: { slug: string }) {
  const course = await fetchCourse(slug);

  return course ? <Course course={course} /> : <CourseNotFound />;
}
