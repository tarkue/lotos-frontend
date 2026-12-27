import { fetchCourse } from "./settings";
import { ThemeEditor } from "@/src/features/course-theme";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { Typography } from "@/src/shared/ui/typography";
import { SettingsNotFound } from "./settings/not-found";

export default async function ThemePage({ slug }: { slug: string }) {
  if (!/^[1-9]\d*$/.test(slug) || !Number.isSafeInteger(Number(slug)))
    return <SettingsNotFound />;
  const course = await fetchCourse(slug);
  if (!course) return <SettingsNotFound />;
  return (
    <div className="w-full min-w-0 space-y-4 pt-5 md:pt-9 text-black">
      <TeacherCourseSidebar courseId={course.id} title={course.title} />
      <Typography.Heading className="hyphens-auto [overflow-wrap:anywhere] max-sm:text-2xl max-sm:leading-normal sm:text-3xl sm:leading-9">
        Оформление курса
      </Typography.Heading>
      <ThemeEditor key={course.id} id={course.id} title={course.title} />
    </div>
  );
}
