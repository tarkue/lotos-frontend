import { isCourseRouteId } from "@/src/shared/libs/course-href";
import { notFound, redirect } from "next/navigation";
import Versions from "@/src/pages/course/versions";
export default async function Page({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  if (courseId !== "new" && !isCourseRouteId(courseId)) notFound();
  if (courseId !== "new")
    redirect("/catalog/courses/" + courseId + "?version=draft");
  return <Versions />;
}
