import { isCourseRouteId } from "@/src/shared/libs/course-href";
import { notFound } from "next/navigation";
import Journal from "@/src/pages/journal";
export default async function Page({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  if (!isCourseRouteId(courseId))
    notFound();
  return <Journal key={courseId} course={Number(courseId)} />;
}
