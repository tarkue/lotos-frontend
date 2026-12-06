import { api } from "@/src/shared/api";
import { PaginatedCoursesResponseDTO } from "@/src/shared/api/exports";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { ProgressTeacherSidebar } from "@/src/widgets/progress-sidebar";
import { ProgressTeacherTable } from "@/src/widgets/progress-table/teacher";
import { notFound, redirect } from "next/navigation";
import { isAxiosError } from "axios";

export async function fetchMyCourses(search?: string) {
  return await sfwr(api.teacher.getMyCourses, {
    search: search,
    page_size: 100,
  });
}

export async function fetchCourseProgress(
  courses: PaginatedCoursesResponseDTO,
  slug: string | undefined,
  page?: string,
) {
  const [firstCourse] = courses.courses;

  if (!firstCourse) return null;
  if (!slug) {
    redirect(formatEndpoint(Endpoint.PROGRESS_COURSE, [firstCourse.id]));
  }

  const courseId = Number(slug);
  if (!/^\d+$/.test(slug) || !Number.isSafeInteger(courseId) || courseId < 1) {
    notFound();
  }

  const pageNumber = Number(page);
  try {
    return await sfwr(api.teacher.getCourseProgressOverview, courseId, {
      page: Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1,
    });
  } catch (error) {
    if (isAxiosError(error) && (error.status === 403 || error.status === 404)) {
      notFound();
    }
    throw error;
  }
}

export default async function ProgressTeacherPage({
  searchParams,
  params,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const slug = await params;
  const { p } = await searchParams;
  const courses = await fetchMyCourses();

  const progress = await fetchCourseProgress(courses, slug?.slug, p);

  return (
    <>
      {progress && <ProgressTeacherSidebar courses={courses.courses} />}
      <Container
        component="main"
        variant="large"
        className="flex flex-col gap-9 mt-9 h-max min-h-[calc(100dvh-var(--footer-height-and-padding)-36px)]"
      >
        <div className="flex flex-col gap-1 w-full">
          <Typography.Heading className="text-dark-gray">
            Общий прогресс
          </Typography.Heading>
          <Typography.Body className="text-light-gray">
            Прогресс учеников по курсам, которые вы ведёте.
          </Typography.Body>
        </div>
        {progress ? (
          <ProgressTeacherTable data={progress} />
        ) : (
          <Typography.Body className="text-dark-gray">
            Здесь появится прогресс учеников, когда вы создадите курс или вас
            добавят в редакторы курса.
          </Typography.Body>
        )}
      </Container>
    </>
  );
}
