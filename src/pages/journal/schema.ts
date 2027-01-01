import { z } from "zod";

export const lessonSchema = z.object({
  topic: z.string().trim().min(1).max(255),
  date: z.iso.datetime({ local: true, precision: -1 }),
});

const id = z.coerce.number().int().positive();
export const gradeSchema = z.object({
  student: id,
  lesson: z
    .literal("")
    .transform(() => null)
    .or(id),
  score: z
    .string()
    .min(1)
    .pipe(z.coerce.number<string>().int().min(0).max(100)),
  comment: z
    .string()
    .trim()
    .max(2000)
    .transform((value) => value || null),
});

export const attendanceSchema = z.enum(["present", "late", "absent"]);
