import Link from "next/link";
import { CourseAction } from "@/src/features/course-action";
import { api } from "@/src/shared/api";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Typography } from "@/src/shared/ui/typography";
import { CourseCatalog } from "@/src/widgets/course-catalog";
import { redirect } from "next/navigation";

export async function fetchMyCourses() {
  try {
    return await sfwr(api.student.getMyCourses);
  } catch {
    redirect(Endpoint.ALL_COURSES);
  }
}

export default async function MyCoursePage() {
  const { courses } = await fetchMyCourses();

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
            className="text-primary-hover underline"
            href={Endpoint.ALL_COURSES}
          >
            В каталог курсов
          </Link>
        </Typography.Body>
      )}
    </>
  );
}
