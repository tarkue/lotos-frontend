import { api } from "@/src/shared/api";
import { roleSwitcher } from "@/src/shared/libs/role-switcher";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { CourseSettings } from "@/src/widgets/course-settings";
import { cookies } from "next/headers";
import { SettingsNotFound } from "./not-found";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { CourseAction } from "@/src/features/course-action";
import { Course } from "@/src/entity/course";
import { CourseTeacherList } from "@/src/widgets/course-editor-list";
import { getFullName } from "@/src/entity/user";
import { ApplicationList } from "@/src/widgets/application-list";
import { UserListForDelete } from "@/src/widgets/user-list-for-delete";
import { PaginatedApplicationsResponseDTO } from "@/src/shared/api/exports";

export async function fetchCourse(slug: string) {
  const cookieStore = await cookies();

  if (!Number.isInteger(Number.parseInt(slug))) {
    return null;
  }

  const courseId = Number.parseInt(slug);
  const role = cookieStore.get("role")?.value;

  try {
    return await roleSwitcher(role, {
      teacher: async () => await sfwr(api.teacher.getCourse, courseId),
      admin: async () => await sfwr(api.teacher.getCourse, courseId),
      student: () => null,
      unauthorized: () => null,
    });
  } catch {
    return null;
  }
}

export async function fetchAllUsersOnCourse(
  course: Course,
  search?: string | undefined,
  page?: string,
) {
  return await sfwr(api.teacher.getStudentsFromCourse, course.id, {
    page: page ? Number.parseInt(page) : undefined,
    search: search,
  });
}

export async function fetchAllTeachersOnCourse(
  course: Course,
  search?: string | undefined,
  page?: string,
) {
  const res = await sfwr(api.teacher.getEditors, course.id, {
    page: page ? Number.parseInt(page) : undefined,
    search,
  });

  res.editors.map((el) => {
    el.full_name = getFullName(el.user);
  });

  return res;
}

export async function fetchAllApplicationsOfCourse(
  course: Course,
  search?: string,
  page?: string,
): Promise<PaginatedApplicationsResponseDTO> {
  const res = await sfwr(api.teacher.getCourseApplications, course.id, {
    page: page ? Number.parseInt(page) : undefined,
    search,
  });

  res.applications.map((el) => {
    el.user.full_name = getFullName(el.user);
  });

  return res;
}

export default async function CourseSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; route?: string }>;
  searchParams: {
    students_q?: string;
    students_p?: string;
    applications_q?: string;
    applications_p?: string;
    teachers_q?: string;
    teachers_p?: string;
  };
}) {
  const { slug } = await params;
  const {
    teachers_p,
    teachers_q,
    students_p,
    students_q,
    applications_p,
    applications_q,
  } = searchParams;

  const course = await fetchCourse(slug);
  if (!course) return <SettingsNotFound />;
  const teachers = await fetchAllTeachersOnCourse(
    course,
    teachers_q,
    teachers_p,
  );
  const applications = await fetchAllApplicationsOfCourse(
    course,
    applications_q,
    applications_p,
  );
  const users = await fetchAllUsersOnCourse(course, students_q, students_p);
  return (
    <>
      <TeacherCourseSidebar courseId={course.id} title={course.title} />
      <div className="@container w-full min-w-0 space-y-3 pt-4 text-black">
        <CourseSettings.TabBar courseId={course.id} active="about" />
        <div className="rounded-xl bg-white p-[16px] @max-[8rem]:px-[8px]">
          <CourseSettings.Form course={course} action={CourseAction.Delete} />
        </div>
      </div>
      <div className="contents [&_td[colspan]]:text-dark-gray">
        <CourseTeacherList teachers={teachers} course={course} />
        <ApplicationList
          applications={applications.applications}
          total={applications.total}
          pageSize={applications.page_size}
        />
        <UserListForDelete users={users.students} course={course} />
      </div>
    </>
  );
}
