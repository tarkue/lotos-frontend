import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Typography } from "@/src/shared/ui/typography";
import { buttonVariants } from "@/src/shared/ui/button";
import Link from "next/link";
import { CourseAction } from "@/src/features/course-action";
import { QueryPagination } from "@/src/features/pagination";
import { QuerySearch } from "@/src/features/search";
import { api } from "@/src/shared/api";
import {
  sfwr,
  loadRestrictedPage,
} from "@/src/shared/libs/server-fetch-with-refresh";
import { CourseCatalog } from "@/src/widgets/course-catalog";

export async function FetchCreatedCourses(search?: string, page?: string) {
  return await sfwr(api.teacher.getMyCourses, {
    page: page ? Number.parseInt(page) : undefined,
    search: search,
  });
}

export default async function CreatedCoursePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; p: string }>;
}) {
  const { q, p } = await searchParams;
  const result = await loadRestrictedPage(() => FetchCreatedCourses(q, p));
  if (!result)
    return (
      <div className="flex flex-col gap-3">
        <Typography.Heading>Мои курсы</Typography.Heading>
        <Typography.Body>
          Раздел доступен преподавателям и администраторам.
        </Typography.Body>
        <Link
          className="inline-flex min-h-11 items-center self-start text-primary-hover underline"
          href={Endpoint.ALL_COURSES}
        >
          В каталог курсов
        </Link>
      </div>
    );
  const { total_pages, courses } = result;
  return (
    <div className="w-full gap-6 flex flex-col">
      <div className="w-full gap-4 flex flex-col">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <Typography.Heading>Мои курсы</Typography.Heading>
          <div className="flex flex-col gap-3 max-sm:[&>div]:max-w-none sm:flex-row sm:items-center">
            <QuerySearch />
            <Link
              className={buttonVariants({
                className: "shrink-0 hover:bg-primary-hover",
              })}
              href="/catalog/versions/new"
            >
              Создать черновик
            </Link>
          </div>
        </div>
        {courses.length ? (
          <CourseCatalog.List courses={courses} action={CourseAction.None} />
        ) : (
          <Typography.Body className="text-dark-gray">
            {q
              ? "По вашему запросу ничего не найдено."
              : "У вас пока нет курсов."}
          </Typography.Body>
        )}
      </div>
      <QueryPagination total={total_pages} />
    </div>
  );
}
