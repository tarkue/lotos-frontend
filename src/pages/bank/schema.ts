import { z } from "zod";

export const testNumberSchema = z
  .string()
  .trim()
  .regex(/^\d+$/)
  .pipe(z.coerce.number<string>().int().positive());

const classification = z.object({
  category: z.string().trim().min(1, "Введите категорию.").max(100),
  difficulty: z.enum(["easy", "medium", "hard"]),
});

export const filterSchema = classification.extend({
  category: z.string().trim().max(100),
  difficulty: classification.shape.difficulty.or(z.literal("")),
});

export const generationSchema = classification.extend({
  count: z.coerce.number().int().min(3).max(20),
  types: z.enum(["single", "multiple", "both"]),
});

export const buildSchema = (size: number) =>
  z.object({
    title: z.string().trim().min(1, "Введите название теста.").max(255),
    threshold: z
      .string()
      .min(1)
      .pipe(z.coerce.number<string>().int().min(0).max(100)),
    minutes: z.literal("").or(z.coerce.number().int().min(1).max(10080)),
    sample: z.literal("").or(z.coerce.number().int().min(1).max(size)),
  });

const requiredText = z
  .string()
  .trim()
  .min(1, "Заполните вопрос и варианты ответов.")
  .max(10000);
export const questionSchema = classification
  .extend({
    text: requiredText,
    type: z.enum(["single", "multiple"]),
    hint_text: z
      .string()
      .trim()
      .max(4000)
      .transform((value) => value || null),
    options: z
      .array(z.object({ content: requiredText, is_correct: z.boolean() }))
      .min(2)
      .max(100),
  })
  .refine(
    ({ options }) =>
      new Set(options.map((o) => o.content.toLowerCase())).size ===
      options.length,
    "Варианты должны быть уникальны.",
  )
  .refine(({ type, options }) => {
    const count = options.filter((o) => o.is_correct).length;
    return type === "single" ? count === 1 : count >= 2;
  }, "Проверьте число правильных ответов.");
