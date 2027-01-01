import { z } from "zod";

const selection = z.union([
  z.literal("draft"),
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .refine((value) => Number.isSafeInteger(Number(value))),
]);

type Params = Pick<URLSearchParams, "getAll" | "toString"> | null;

export function courseVersion(params: Params) {
  const values = params?.getAll("version") ?? [];
  return values.length === 1 ? selection.safeParse(values[0]).data : undefined;
}

export { courseHref } from "@/src/shared/libs/course-href";
