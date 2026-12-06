import { api } from "@/src/shared/api";
import { QuestionType } from "@/src/shared/api/enum/question-type.enum";
import type { QuestionResponseDTO } from "@/src/shared/api/dto/test.dto";

export interface QuestionDraft {
  id?: number;
  type?: QuestionType;
  title: string;
  fields: { id?: number; title: string; isTrue: boolean }[];
}

export function questionDraft(question: QuestionResponseDTO): QuestionDraft {
  return {
    id: question.id,
    type: question.type,
    title: question.text,
    fields: question.options.map((option) => ({
      id: option.id,
      title: option.content,
      isTrue: option.is_correct,
    })),
  };
}

export function validateQuestions(questions: QuestionDraft[]) {
  if (!questions.length) return { index: 0, message: "Добавьте вопрос." };
  for (const [index, q] of questions.entries()) {
    const number = index + 1;
    if (!q.title.trim())
      return { index, message: `Вопрос ${number}: введите текст.` };
    if (q.type === QuestionType.TEXT) continue;
    const answers = q.fields.filter((a) => a.title.trim());
    if (
      q.fields.some((a) => a.id && !a.title.trim()) ||
      answers.length < 2 ||
      !answers.some((a) => a.isTrue)
    ) {
      return {
        index,
        message: `Вопрос ${number}: заполните варианты ответа (минимум два) и отметьте правильный.`,
      };
    }
  }
}

export async function saveQuestions(
  context: [
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
  ],
  questions: QuestionDraft[],
  onCreated: (index: number, draft: QuestionDraft) => void,
) {
  const error = validateQuestions(questions);
  if (error) throw new Error(error.message);
  for (const [index, q] of questions.entries()) {
    const answers = q.fields.filter((a) => a.title.trim());
    const multiple =
      q.type === QuestionType.MULTIPLE ||
      answers.filter((a) => a.isTrue).length > 1;
    const type =
      q.type === QuestionType.TEXT
        ? QuestionType.TEXT
        : multiple
          ? QuestionType.MULTIPLE
          : QuestionType.SINGLE;
    const question = { text: q.title, position: index + 1, type };
    if (q.id) {
      const option_updates = answers.flatMap((a) =>
        a.id ? [{ id: a.id, content: a.title, is_correct: a.isTrue }] : [],
      );
      await api.test.updateQuestion(...context, q.id, {
        ...question,
        option_updates,
      });
    } else {
      const saved = await api.test.createQuestion(...context, {
        ...question,
        options: answers.map((a) => ({
          content: a.title,
          is_correct: a.isTrue,
        })),
      });
      onCreated(index, questionDraft(saved));
    }
  }
}
