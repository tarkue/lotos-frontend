import { api } from "@/src/shared/api";
import { roleSwitcher } from "@/src/shared/libs/role-switcher";
import {
  loadRestrictedPage,
  sfwr,
} from "@/src/shared/libs/server-fetch-with-refresh";
import { CourseSettings } from "@/src/widgets/course-settings";
import { cookies } from "next/headers";
import { SettingsNotFound } from "./not-found";
import { PublishedColors } from "@/src/features/course-theme";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { CourseAction } from "@/src/features/course-action";
import { CourseTeacherList } from "@/src/widgets/course-editor-list";
import { getFullName } from "@/src/entity/user";
import { ApplicationList } from "@/src/widgets/application-list";
import { UserListForDelete } from "@/src/widgets/user-list-for-delete";
import { ApplicationStatus } from "@/src/shared/api/exports";

export async function fetchCourse(slug: string) {
  const cookieStore = await cookies();

  if (!/^[1-9]\d*$/.test(slug) || !Number.isSafeInteger(Number(slug))) {
    return null;
  }

  const courseId = Number(slug);
  const role = cookieStore.get("role")?.value;

  try {
    const course = await roleSwitcher(role, {
      teacher: async () => await sfwr(api.teacher.getCourse, courseId),
      admin: async () => await sfwr(api.teacher.getCourse, courseId),
      student: () => null,
      unauthorized: () => null,
    });
    return course?.id === courseId ? course : null;
  } catch {
    return null;
  }
}

function pageNumber(value?: string) {
  return value &&
    /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(Number(value))
    ? Number(value)
    : 1;
}

async function loadPage<T extends { total_pages: number }>(
  page: number,
  read: (page: number) => Promise<T>,
) {
  const result = await read(page);
  // The last pending row can disappear after a decision.
  return result.total_pages > 0 && page > result.total_pages
    ? read(result.total_pages)
    : result;
}

export default async function CourseSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; route?: string }>;
  searchParams: {
    students_q?: string;
    students_p?: string;
    applications_p?: string;
    teachers_q?: string;
    teachers_p?: string;
  };
}) {
  const { slug } = await params;
  const { teachers_p, teachers_q, students_p, students_q, applications_p } =
    searchParams;

  const course = await fetchCourse(slug);
  if (!course) return <SettingsNotFound />;
  const applications = await loadRestrictedPage(() =>
    loadPage(pageNumber(applications_p), (page) =>
      sfwr(api.teacher.getCourseApplications, course.id, {
        page,
        status: ApplicationStatus.PENDING,
      }),
    ),
  );
  // Admins can read course details and edit branding without managing enrollment.
  const teachers =
    applications &&
    (await loadRestrictedPage(() =>
      sfwr(api.teacher.getEditors, course.id, {
        page: pageNumber(teachers_p),
        search: teachers_q,
      }),
    ));
  teachers?.editors.forEach((editor) => {
    editor.full_name = getFullName(editor.user).trim() || editor.user.email;
  });
  const users =
    applications &&
    (await loadRestrictedPage(() =>
      loadPage(pageNumber(students_p), (page) =>
        sfwr(api.teacher.getStudentsFromCourse, course.id, {
          page,
          search:
            typeof students_q === "string"
              ? students_q.trim() || undefined
              : undefined,
        }),
      ),
    ));
  return (
    <>
      <PublishedColors id={course.id} />
      <TeacherCourseSidebar courseId={course.id} title={course.title} />
      <div className="@container w-full min-w-0 space-y-3 pt-4 text-black">
        <CourseSettings.TabBar courseId={course.id} active="about" />
        <div className="rounded-xl bg-white p-[16px] @max-[8rem]:px-[8px]">
          {applications ? (
            <CourseSettings.Form
              course={course}
              action={teachers ? CourseAction.Delete : undefined}
            />
          ) : (
            <p>
              Основные настройки и заявки доступны создателю и редакторам курса.
            </p>
          )}
        </div>
      </div>
      <div className="contents [&_table]:text-dark-gray">
        {teachers && <CourseTeacherList teachers={teachers} course={course} />}
        {applications && (
          <ApplicationList
            applications={applications.applications.filter(
              (row) =>
                row.status === ApplicationStatus.PENDING &&
                row.course.id === course.id &&
                Number.isSafeInteger(row.id) &&
                row.id > 0,
            )}
            total={applications.total}
            pageSize={applications.page_size}
          />
        )}
        {users && (
          <UserListForDelete
            {...users}
            canRemove={!!teachers}
            course={course}
          />
        )}
      </div>
    </>
  );
}
