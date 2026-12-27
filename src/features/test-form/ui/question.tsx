import { Lightbulb } from "lucide-react";
import { useId } from "react";
import type { TestQuestionForStudentDTO } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { AnswerContent } from "@/src/entity/question";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { Checkbox } from "@/src/shared/ui/checkbox";
import { Input } from "@/src/shared/ui/input";
import { RadioButton } from "@/src/shared/ui/radio";
import type { Draft } from "../models/draft";

export function Question({
  question,
  number,
  answer,
  showHint,
  update,
  missing,
}: {
  question: TestQuestionForStudentDTO;
  number: number;
  answer: Draft[string];
  showHint: boolean;
  update: (value: Draft[string]) => void;
  missing: boolean;
}) {
  const id = useId();
  const multiple = question.type === "multiple";
  const Choice = multiple ? Checkbox : RadioButton;
  const props = {
    name: String(question.id),
    "aria-invalid": missing,
    "aria-describedby": missing ? id + "-error" : undefined,
  };
  return (
    <div className="rounded-2xl bg-base p-4 sm:p-6">
      <fieldset
        aria-describedby={id + "-prompt"}
        className="min-w-0 scroll-mt-44 space-y-2"
        onFocus={(e) => {
          // Moving a pressed choice before pointerup cancels its click.
          if (!e.target.matches(":focus-visible")) return;
          const box = e.currentTarget.getBoundingClientRect();
          if (box.top < 160 && box.height < window.innerHeight - 185)
            e.currentTarget.scrollIntoView({ block: "start" });
        }}
      >
        <legend className="w-full text-sm font-medium text-dark-gray">
          Вопрос {number}
        </legend>
        <div id={id + "-prompt"} className="min-w-0 text-lg font-semibold">
          <MarkdownContent content={question.text} />
        </div>
        {multiple && (
          <p className="text-sm text-dark-gray">
            Выберите все подходящие варианты
          </p>
        )}
        {question.type === "text" ? (
          <Input
            {...props}
            label="Ваш ответ"
            autoComplete="off"
            value={answer.text ?? ""}
            onChange={(e) => update({ text: e.target.value })}
          />
        ) : (
          question.options.map((option) => {
            const selected = answer.selected ?? [];
            const optionId = id + "-" + option.id;
            return (
              <div
                key={option.id}
                className="relative flex min-h-12 items-center gap-3 rounded-xl border border-base-border px-3 hover:bg-base-raised has-checked:border-primary has-checked:bg-primary-subtitle has-focus-visible:outline-2 has-focus-visible:outline-primary-hover"
              >
                <Choice
                  className="relative [&_input]:inset-0 [&_input]:z-10 [&_input]:m-0 [&_input]:size-full [&_input]:cursor-pointer [&_input]:opacity-0 [&_input]:[clip:auto] [&_input]:[clip-path:none]"
                  {...props}
                  id={optionId}
                  value={option.id}
                  checked={selected.includes(option.id)}
                  onChange={(e) => {
                    update({
                      selected: multiple
                        ? e.target.checked
                          ? [...selected, option.id]
                          : selected.filter((value) => value !== option.id)
                        : [option.id],
                    });
                  }}
                />
                <label
                  htmlFor={optionId}
                  className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center py-2 before:absolute before:inset-0 [&>span]:relative"
                >
                  <AnswerContent content={option.content} />
                </label>
              </div>
            );
          })
        )}
        {missing && (
          <p id={id + "-error"} role="alert" className="text-red">
            Ответьте на вопрос
          </p>
        )}
        {showHint && question.hint_text && (
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-auto min-h-11 max-w-full whitespace-normal px-1 py-2 text-primary-hover hover:underline"
              aria-expanded={!!answer.hint}
              aria-controls={id + "-hint"}
              aria-disabled={!!answer.hint}
              onClick={() => {
                if (!answer.hint) update({ hint: true });
              }}
            >
              <Lightbulb size={18} aria-hidden />
              {answer.hint ? "Подсказка открыта" : "Показать подсказку"}
            </Button>
            <p
              id={id + "-hint"}
              role="status"
              hidden={!answer.hint}
              className="rounded-xl bg-primary-subtitle p-3"
            >
              {answer.hint && question.hint_text}
            </p>
          </>
        )}
      </fieldset>
    </div>
  );
}
