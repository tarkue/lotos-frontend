export const activityIdPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const maxH5pQuestionLength = 500;

export type H5pContent =
  | { type: "package"; id: string }
  | { type: "true-false"; question: string; correct: boolean };

export function parseH5p(value: string): H5pContent | undefined {
  const text = value.trim();
  if (activityIdPattern.test(text)) return { type: "package", id: text };
  if (!text.startsWith("{") || text.length > 4096) return;

  try {
    const { type, question, correct } = JSON.parse(text);
    if (
      type === "true-false" &&
      typeof question === "string" &&
      question.trim().length > 0 &&
      question.length <= maxH5pQuestionLength &&
      typeof correct === "boolean"
    ) {
      return { type, question: question.trim(), correct };
    }
  } catch {
    return;
  }
}

export function h5pSource(content: H5pContent) {
  return content.type === "package" ? content.id : JSON.stringify(content);
}
