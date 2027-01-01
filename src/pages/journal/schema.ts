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

const studentSchema = z.object({
  student_id: z.number().int().positive(),
  student_name: z.string(),
  is_enrolled: z.boolean(),
});

const rosterPage = z.object({
  page: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
  items: z.array(studentSchema),
});

export const studentsPageSchema = rosterPage.refine(
  ({ items, total }) => items.length > 0 || total === 0,
);
export const attendancePageSchema = rosterPage.extend({
  items: z.array(studentSchema.extend({ status: attendanceSchema.nullable() })),
}).refine(({ items, total, page }) => items.length > 0 || total === 0 || page > 1);

export type Student = z.infer<typeof studentSchema>;
export type Attendance = z.infer<typeof attendancePageSchema>["items"][number];
