import { notFound } from "next/navigation";
import Journal from "@/src/pages/journal";
export default async function Page({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  if (!/^[1-9]\d*$/.test(courseId) || !Number.isSafeInteger(Number(courseId)))
    notFound();
  return <Journal key={courseId} course={Number(courseId)} />;
}
