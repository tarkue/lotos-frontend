import { notFound, redirect } from "next/navigation";
import Versions from "@/src/pages/course/versions";
export default async function Page({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  if (
    courseId !== "new" &&
    (!/^[1-9]\d*$/.test(courseId) || !Number.isSafeInteger(Number(courseId)))
  )
    notFound();
  if (courseId !== "new")
    redirect("/catalog/courses/" + courseId + "?version=draft");
  return <Versions />;
}
