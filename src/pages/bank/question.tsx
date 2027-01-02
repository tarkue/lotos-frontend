import { useState } from "react";
import { Icon } from "@/src/shared/ui/icon";
import { Button } from "@/src/shared/ui/button";
import { Checkbox, CheckboxField } from "@/src/shared/ui/checkbox";
import { RadioButton } from "@/src/shared/ui/radio";
import { TextArea } from "@/src/shared/ui/textarea";
import { SelectField } from "@/src/shared/ui/select/field";
import { answerTypes, QuestionInput } from "./question-fields";
import { levels, type Item } from "./model";
export function Question({
  item,
  checked,
  toggle,
  edit,
  disabled = false,
}: {
  item: Item;
  checked: boolean;
  toggle: () => void;
  edit: () => void;
  disabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article
      className={
        "@container min-w-0 scroll-mt-24 scroll-mb-24 first:rounded-t-2xl last:rounded-b-2xl [overflow-wrap:anywhere] [&_input]:scroll-my-28 [&_button]:scroll-my-28 " +
        (checked ? "bg-primary-subtitle" : "bg-white")
      }
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 px-3 py-2 @min-[740px]:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="col-span-full min-w-0 @min-[740px]:col-span-1">
          <CheckboxField
            checked={checked}
            disabled={disabled}
            onChange={(event) => {
              const row = event.currentTarget.closest("article");
              if (event.currentTarget.checked)
                requestAnimationFrame(() =>
                  row?.scrollIntoView({ block: "nearest" }),
                );
              toggle();
            }}
            field={
              <span className="flex min-h-11 items-center py-2 font-semibold hover:text-primary-hover">
                {item.text}
              </span>
            }
          />
          <p className="pl-8 text-dark-gray">
            {item.category} · {levels[item.difficulty]} ·{" "}
            {item.type === "single" ? "Один ответ" : "Несколько ответов"}
            {item.generated_by_nn && " · ИИ"}
          </p>
        </div>
        <Button
          variant="ghost"
          className="justify-self-start px-1 text-primary hover:underline"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          Ответы
        </Button>
        <Button variant="muted" className="px-3" onClick={edit}>
          Изменить
        </Button>
        {expanded && (
          <div className="col-span-full min-w-0 py-2 @min-[440px]:pl-8">
            {item.options.map((o, i) => (
              <p key={i} className="py-1">
                {o.is_correct ? "✓ Верно · " : "— "}
                {o.content}
              </p>
            ))}
            {item.hint_text && <p>Подсказка · {item.hint_text}</p>}
          </div>
        )}
      </div>
    </article>
  );
}

export const difficulties = Object.entries(levels).map(([value, label]) => ({
  value,
  label,
}));

export type QuestionFieldProps = {
  disabled: boolean;
  onEdit: () => void;
};

export function Classification({
  item,
  disabled,
  onEdit,
}: QuestionFieldProps & { item?: Item }) {
  return (
    <div className="grid items-start gap-3 sm:grid-cols-2">
      <QuestionInput
        label="Категория"
        name="category"
        required
        pattern=".*\S.*"
        maxLength={100}
        defaultValue={item?.category}
      />
      <SelectField
        label="Сложность"
        name="difficulty"
        options={difficulties}
        initial={item?.difficulty ?? "medium"}
        disabled={disabled}
        onChange={onEdit}
      />
    </div>
  );
}
export function Editor({
  item,
  disabled,
  onEdit,
}: QuestionFieldProps & { item?: Item }) {
  const [multiple, setMultiple] = useState(item?.type === "multiple");
  const CorrectChoice = multiple ? Checkbox : RadioButton;
  const [options, setOptions] = useState(
    item?.options ?? [
      { content: "", is_correct: true },
      { content: "", is_correct: false },
    ],
  );
  return (
    <>
      <Classification item={item} disabled={disabled} onEdit={onEdit} />
      <TextArea
        label="Вопрос"
        required
        name="text"
        maxLength={10000}
        defaultValue={item?.text}
      />
      <TextArea
        label="Подсказка (необязательно)"
        name="hint_text"
        maxLength={4000}
        defaultValue={item?.hint_text ?? ""}
      />
      <SelectField
        label="Тип вопроса"
        name="type"
        options={answerTypes}
        initial={item?.type ?? "single"}
        disabled={disabled}
        onChange={(type) => {
          onEdit();
          setMultiple(type === "multiple");
          if (type === "single") {
            const correct = options.findIndex((option) => option.is_correct);
            setOptions(
              options.map((o, i) => ({ ...o, is_correct: i === correct })),
            );
          }
        }}
      />
      <fieldset className="min-w-0 space-y-2">
        <legend>
          Отметьте{" "}
          {multiple
            ? "не менее двух правильных ответов"
            : "один правильный ответ"}
        </legend>
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-1">
            <div className="grid size-11 shrink-0 place-items-center">
              <CorrectChoice
                className={
                  multiple
                    ? "[&_label]:before:absolute [&_label]:before:-inset-3"
                    : "relative before:absolute before:-inset-3"
                }
                aria-label={"Верный ответ " + (i + 1)}
                name="correct"
                value={i}
                checked={o.is_correct}
                onChange={(e) =>
                  setOptions(
                    options.map((v, j) => ({
                      ...v,
                      is_correct:
                        i === j ? e.target.checked : multiple && v.is_correct,
                    })),
                  )
                }
              />
            </div>
            <TextArea
              rows={1}
              name="option"
              placeholder={"Вариант " + (i + 1)}
              aria-label={"Вариант " + (i + 1)}
              required
              maxLength={10000}
              value={o.content}
              onChange={(e) =>
                setOptions(
                  options.map((v, j) =>
                    i === j ? { ...v, content: e.target.value } : v,
                  ),
                )
              }
            />
            {options.length > 2 && (
              <Button
                type="button"
                variant="muted"
                size="none"
                className="size-11 shrink-0 rounded-lg"
                aria-label={"Убрать вариант " + (i + 1)}
                onClick={() => {
                  onEdit();
                  setOptions(options.filter((_, j) => j !== i));
                }}
              >
                <Icon glyph="close" size="24" color="black" />
              </Button>
            )}
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          disabled={options.length >= 100}
          onClick={() => {
            onEdit();
            setOptions([...options, { content: "", is_correct: false }]);
          }}
        >
          Добавить вариант
        </Button>
      </fieldset>
    </>
  );
}
