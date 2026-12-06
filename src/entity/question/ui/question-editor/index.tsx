import { RichEditor } from "@/src/shared/ui/rich-editor";
import { Typography } from "@/src/shared/ui/typography";
import type { QuestionDraft } from "../../models/question-draft";
import { QuestionField } from "../question-field";

export function QuestionEditor({
  question,
  number,
  total,
  onChange,
}: {
  question: QuestionDraft;
  number: number;
  total: number;
  onChange: (updates: Partial<QuestionDraft>) => void;
}) {
  return (
    <div className="min-w-0 space-y-6">
      <div className="min-w-0 space-y-2">
        <Typography.Subtitle>
          Вопрос {number} из {total}
        </Typography.Subtitle>
        <RichEditor
          label="Текст вопроса"
          rows={3}
          value={question.title}
          onChange={(title) => onChange({ title })}
        />
      </div>
      {question.fields.length > 0 && (
        <section aria-label="Варианты ответа" className="space-y-3">
          <div className="space-y-1">
            <Typography.Subtitle>Варианты ответа</Typography.Subtitle>
            <p className="text-sm text-dark-gray">
              Формулы LaTeX пишите между знаками <code>$</code>, например{" "}
              <code>$x^2$</code>.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {question.fields.map((field, index) => (
              <QuestionField
                key={field.id ?? index}
                label={`Вариант ответа ${index + 1}`}
                value={field.title}
                checked={field.isTrue}
                onChange={(title, isTrue) =>
                  onChange({
                    fields: question.fields.map((answer, position) =>
                      position === index
                        ? { ...answer, title, isTrue }
                        : answer,
                    ),
                  })
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
