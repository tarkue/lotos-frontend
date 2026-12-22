import { useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { Checkbox, CheckboxField } from "@/src/shared/ui/checkbox";
import { RadioButton } from "@/src/shared/ui/radio";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { NativeSelect } from "@/src/shared/ui/native-select";
import { levels, Levels, type Item } from "./model";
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
        "grid min-w-0 scroll-mt-24 scroll-mb-24 grid-cols-[1fr_auto] items-center gap-x-3 px-4 py-3 first:rounded-t-2xl last:rounded-b-2xl sm-2:grid-cols-[minmax(0,1fr)_auto_auto] [overflow-wrap:anywhere] [&_input]:scroll-my-28 [&_button]:scroll-my-28 " +
        (checked ? "bg-primary-subtitle" : "bg-white")
      }
    >
      <div className="col-span-2 min-w-0 sm-2:col-span-1">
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
        <p className="pl-8 text-sm text-dark-gray">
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
        <div className="col-span-full min-w-0 py-2 sm:pl-8">
          {item.options.map((o, i) => (
            <p key={i} className="py-1">
              {o.is_correct ? "✓ Верно · " : "— "}
              {o.content}
            </p>
          ))}
          {item.hint_text && <p>Подсказка · {item.hint_text}</p>}
        </div>
      )}
    </article>
  );
}
export function Classification({ item }: { item?: Item }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Input
        label="Категория"
        name="category"
        required
        pattern=".*\S.*"
        maxLength={100}
        defaultValue={item?.category}
      />
      <label>
        Сложность
        <NativeSelect
          name="difficulty"
          defaultValue={item?.difficulty ?? "medium"}
        >
          <Levels />
        </NativeSelect>
      </label>
    </div>
  );
}
export function Editor({
  item,
  onOptionsChange,
}: {
  item?: Item;
  onOptionsChange?: () => void;
}) {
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
      <Classification item={item} />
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
      <label>
        Тип вопроса
        <NativeSelect
          name="type"
          value={multiple ? "multiple" : "single"}
          onChange={(e) => {
            setMultiple(e.target.value === "multiple");
            if (e.target.value === "single")
              setOptions(
                options.map((o, i) => ({
                  ...o,
                  is_correct: i === options.findIndex((x) => x.is_correct),
                })),
              );
          }}
        >
          <option value="single">Один ответ</option>
          <option value="multiple">Несколько ответов</option>
        </NativeSelect>
      </label>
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
                aria-label={"Убрать вариант " + (i + 1)}
                onClick={() => {
                  onOptionsChange?.();
                  setOptions(options.filter((_, j) => j !== i));
                }}
              >
                ×
              </Button>
            )}
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          disabled={options.length >= 100}
          onClick={() => {
            onOptionsChange?.();
            setOptions([...options, { content: "", is_correct: false }]);
          }}
        >
          Добавить вариант
        </Button>
      </fieldset>
    </>
  );
}
