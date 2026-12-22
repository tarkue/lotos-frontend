import { useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { card, field, levels, Levels, type Item } from "./model";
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
  return (
    <article
      className={card + (checked ? " border-primary ring-1 ring-primary" : "")}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-dark-gray">
        <span className="rounded-lg bg-base-raised px-2 py-1">
          {item.category}
        </span>
        {levels[item.difficulty]} ·{" "}
        {item.type === "single" ? "Один ответ" : "Несколько ответов"}
        {item.generated_by_nn && " · ИИ"}
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 hover:text-primary-hover text-lg font-semibold">
        <input
          className="size-5 shrink-0 accent-primary"
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={toggle}
        />
        {item.text}
      </label>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <details className="min-w-0 flex-1">
          <summary className="cursor-pointer py-3 text-primary hover:underline">
            Ответы
          </summary>
          {item.options.map((o, i) => (
            <p key={i} className="py-1">
              {o.is_correct ? "✓ Верно · " : "— "}
              {o.content}
            </p>
          ))}
          {item.hint_text && <p>Подсказка · {item.hint_text}</p>}
        </details>
        <Button variant="muted" onClick={edit}>
          Изменить
        </Button>
      </div>
    </article>
  );
}
export function Classification({ item }: { item?: Item }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label>
        Категория
        <input
          className={field}
          name="category"
          required
          pattern=".*\S.*"
          maxLength={100}
          defaultValue={item?.category}
        />
      </label>
      <label>
        Сложность
        <select
          name="difficulty"
          className={field}
          defaultValue={item?.difficulty ?? "medium"}
        >
          <Levels />
        </select>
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
  const [options, setOptions] = useState(
    item?.options ?? [
      { content: "", is_correct: true },
      { content: "", is_correct: false },
    ],
  );
  return (
    <>
      <Classification item={item} />
      <label>
        Вопрос
        <textarea
          required
          className={field}
          name="text"
          maxLength={10000}
          defaultValue={item?.text}
        />
      </label>
      <label>
        Подсказка (необязательно)
        <textarea
          name="hint_text"
          className={field}
          maxLength={4000}
          defaultValue={item?.hint_text ?? ""}
        />
      </label>
      <label>
        Тип вопроса
        <select
          className={field}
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
        </select>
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
            <label className="grid size-11 shrink-0 place-items-center">
              <input
                className="size-5 accent-primary"
                aria-label={"Верный ответ " + (i + 1)}
                name="correct"
                type={multiple ? "checkbox" : "radio"}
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
            </label>
            <textarea
              className={field}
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
