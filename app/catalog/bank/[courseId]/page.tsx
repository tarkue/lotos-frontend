import { isCourseRouteId } from "@/src/shared/libs/course-href";
import { notFound } from "next/navigation";
import Bank from "@/src/pages/bank";
export default async function Page({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  if (!isCourseRouteId(courseId))
    notFound();
  return <Bank key={courseId} course={Number(courseId)} />;
}
