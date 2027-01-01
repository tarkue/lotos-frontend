import { fetchCourse } from "./settings";
import { ThemeEditor } from "@/src/features/course-theme";
import { CourseSection, TeacherCourseSidebar } from "@/src/widgets/course";
import { CourseSettings } from "@/src/widgets/course-settings";
import { SettingsNotFound } from "./settings/not-found";

export default async function ThemePage({ slug }: { slug: string }) {
  if (!/^[1-9]\d*$/.test(slug) || !Number.isSafeInteger(Number(slug)))
    return <SettingsNotFound />;
  const course = await fetchCourse(slug);
  if (!course) return <SettingsNotFound />;
  return (
    <CourseSection course={course.id} editor>
      <div className="w-full min-w-0 space-y-3 pt-4 text-black">
        <TeacherCourseSidebar courseId={course.id} title={course.title} />
        <CourseSettings.TabBar courseId={course.id} active="theme" />
        <ThemeEditor key={course.id} id={course.id} title={course.title} />
      </div>
    </CourseSection>
  );
}
