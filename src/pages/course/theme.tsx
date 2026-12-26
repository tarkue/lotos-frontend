import { fetchCourse } from "./settings";
import { ThemeEditor } from "@/src/features/course-theme";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { Typography } from "@/src/shared/ui/typography";
import { notFound } from "next/navigation";

export default async function ThemePage({ slug }: { slug: string }) {
  if (!/^[1-9]\d*$/.test(slug) || !Number.isSafeInteger(Number(slug)))
    notFound();
  const course = await fetchCourse(slug);
  return (
    <div className="w-full min-w-0 space-y-4 pt-5 md:pt-9 text-black">
      <TeacherCourseSidebar courseId={course.id} title={course.title} />
      <Typography.Heading className="max-sm:text-2xl">
        Оформление курса
      </Typography.Heading>
      <ThemeEditor key={course.id} id={course.id} title={course.title} />
    </div>
  );
}
