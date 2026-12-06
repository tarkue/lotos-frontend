export const activityIdPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const lumiContentIdPattern = /^[1-9][0-9]{0,9}$/;
export const maxH5pQuestionLength = 500;

export type H5pContent =
  | { type: "package"; id: string }
  | { type: "lumi"; id: string; title: string }
  | { type: "true-false"; question: string; correct: boolean };

export function parseH5p(value: string): H5pContent | undefined {
  const text = value.trim();
  if (activityIdPattern.test(text)) return { type: "package", id: text };
  if (!text.startsWith("{") || text.length > 4096) return;

  try {
    const { type, question, correct, id, title } = JSON.parse(text);
    if (
      type === "lumi" &&
      typeof id === "string" &&
      lumiContentIdPattern.test(id) &&
      typeof title === "string" &&
      title.length <= 120
    ) {
      return { type, id, title };
    }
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
