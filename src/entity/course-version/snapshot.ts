import { z } from "zod";
import { HomeworkSubmissionFormat } from "../../shared/api/enum/homework-submission-format.enum";
import { QuestionType } from "../../shared/api/enum/question-type.enum";

// DraftSave replaces the entire snapshot. Require the fields serialized by
// DraftResponse, including nullable values and empty arrays. Keep extra keys.
const positive = z.number().int().positive();
const id = positive.nullable();
const text = z.string().nullable();
const example = z.looseObject({ stdin: z.string(), stdout: z.string() });
const homework = z.looseObject({
  id,
  description: z.string(),
  deadline: z.string(),
  allowed_formats: z.array(z.enum(HomeworkSubmissionFormat)).min(1),
  code_config: z
    .looseObject({
      runtime: z.looseObject({
        language: z.string(),
        version: z.string(),
        profile: z.string(),
      }),
      starter: z.string(),
      public: z.array(example).min(1),
      hidden: z.array(example),
    })
    .nullable(),
});
const rules = z.looseObject({
  sample_size: positive.nullable(),
  max_attempts: positive.nullable(),
  shuffle_questions: z.boolean(),
  shuffle_options: z.boolean(),
  opens_at: text,
  closes_at: text,
  correct_answers: z.string(),
  mistakes: z.string(),
  hints: z.string(),
});
const question = z.looseObject({
  id,
  text: z.string(),
  type: z.enum(QuestionType),
  position: positive,
  hint_text: text,
  options: z.array(
    z.looseObject({ id, content: z.string(), is_correct: z.boolean() }),
  ),
});
const test = z.looseObject({
  id,
  title: z.string(),
  num_questions: positive,
  time_limit_seconds: positive.nullable(),
  pass_threshold: z.number().int(),
  status: z.enum(["draft", "published"]),
  generated_by_nn: z.boolean(),
  rules,
  questions: z.array(question),
});
const material = z.looseObject({
  id,
  title: z.string(),
  position: positive,
  type: z.enum(["text", "document", "presentation", "video"]),
  content_url: text,
  text_content: text,
  transcript: text,
  file_ids: z.array(positive),
  homework: z.array(homework),
  tests: z.array(test),
});
const moduleDraft = z.looseObject({
  id,
  title: z.string(),
  position: positive,
  materials: z.array(material),
});
export const draftTheme = z.looseObject({
  schema_version: z.literal(1),
  logo_file_id: id,
  palette: z.looseObject({
    primary: z.string(),
    background: z.string(),
    accent: z.string(),
  }),
});
export const snapshot = z.object({
  course_id: positive,
  revision: positive,
  content: z.looseObject({
    schema_version: z.literal(1),
    title: z.string(),
    modules: z.array(moduleDraft),
    description: text,
    img_url: text,
    theme: draftTheme.nullable(),
  }),
});
