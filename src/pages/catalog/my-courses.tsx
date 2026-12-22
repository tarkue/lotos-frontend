import { QueryPagination } from "@/src/features/pagination";
import Link from "next/link";
import { CourseAction } from "@/src/features/course-action";
import { api } from "@/src/shared/api";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Typography } from "@/src/shared/ui/typography";
import { CourseCatalog } from "@/src/widgets/course-catalog";
import { redirect } from "next/navigation";

export async function fetchMyCourses(page = 1) {
  try {
    return await sfwr((options?: { accessToken?: string }) =>
      api.student.getMyCourses({ ...options, page }),
    );
  } catch {
    redirect(Endpoint.ALL_COURSES);
  }
}

export default async function MyCoursePage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const page = Number((await searchParams).p);
  const { courses, total_pages } = await fetchMyCourses(
    Number.isSafeInteger(page) && page > 0 ? page : 1,
  );

  return (
    <>
      <Typography.Heading>Мои курсы</Typography.Heading>
      {courses.length ? (
        <CourseCatalog.List
          courses={courses}
          action={CourseAction.ProgressPercentage}
        />
      ) : (
        <Typography.Body className="text-dark-gray">
          Здесь пока ничего нет.{" "}
          <Link
            className="inline-flex min-h-11 items-center self-start text-primary-hover underline"
            href={Endpoint.ALL_COURSES}
          >
            В каталог курсов
          </Link>
        </Typography.Body>
      )}
      <QueryPagination total={total_pages} />
    </>
  );
}
