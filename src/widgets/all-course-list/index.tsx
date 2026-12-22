import Link from "next/link";
import { CourseListProps } from "@/src/entity/course";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Typography } from "@/src/shared/ui/typography";
import { CourseCatalog } from "../course-catalog";

export function AllCourseList({
  courses,
  search,
}: CourseListProps & { search?: string }) {
  if (courses.length) return <CourseCatalog.List courses={courses} />;
  return (
    <div role="status" className="flex flex-col items-start gap-1">
      <Typography.Body className="text-dark-gray">
        {search
          ? "По вашему запросу ничего не найдено."
          : "В каталоге пока нет курсов."}
      </Typography.Body>
      {search && (
        <Link
          href={Endpoint.ALL_COURSES}
          className="inline-flex min-h-11 items-center text-primary-hover underline focus-visible:outline-2"
        >
          Сбросить поиск
        </Link>
      )}
    </div>
  );
}
