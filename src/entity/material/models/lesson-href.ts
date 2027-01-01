import { courseHref } from "@/src/shared/libs/course-href";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

// Negative keys are local to a snapshot. Never send them to a live API.
export function lessonHref(
  course: number | string,
  module: number,
  material: number,
  version?: string,
  params: Pick<URLSearchParams, "toString"> | null = null,
) {
  const segment = (key: number) => (version && key < 0 ? "p" + -key : key);
  return courseHref(
    formatEndpoint(Endpoint.MATERIAL, [
      course,
      segment(module),
      segment(material),
    ]),
    params,
    version,
  );
}
