import { notFound } from "next/navigation";
import Versions from "@/src/pages/versions";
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
  return (
    <Versions
      key={courseId}
      course={courseId === "new" ? undefined : Number(courseId)}
    />
  );
}
