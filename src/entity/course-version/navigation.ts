import { z } from "zod";
import { isCourseRouteId } from "@/src/shared/libs/course-href";

const selection = z.union([
  z.literal("draft"),
  z.string().refine(isCourseRouteId),
]);

type Params = Pick<URLSearchParams, "getAll" | "toString"> | null;

export function courseVersion(params: Params) {
  const values = params?.getAll("version") ?? [];
  return values.length === 1 ? selection.safeParse(values[0]).data : undefined;
}

export { courseHref } from "@/src/shared/libs/course-href";
