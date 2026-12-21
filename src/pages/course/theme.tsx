import { fetchCourse } from "./settings";
import { ThemeEditor } from "@/src/features/course-theme";

export default async function ThemePage({ slug }: { slug: string }) {
  const course = await fetchCourse(slug);
  return (
    <div className="my-6 w-full max-w-3xl space-y-4">
      <ThemeEditor key={course.id} id={course.id} title={course.title} />
    </div>
  );
}
