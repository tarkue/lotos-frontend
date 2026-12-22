import { notFound } from "next/navigation";
import Bank from "@/src/pages/bank";
export default async function Page({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  if (!/^[1-9]\d*$/.test(courseId) || !Number.isSafeInteger(Number(courseId)))
    notFound();
  return <Bank key={courseId} course={Number(courseId)} />;
}
