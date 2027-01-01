import { replaceEqualDeep } from "@tanstack/react-query";
import type { Content } from "./model";
import { Preview } from "./editor";

function fields(course: Content) {
  const values = new Map<string, string>();
  values.set("Название курса", course.title);
  values.set("Описание", course.description ?? "");
  for (const unit of course.modules) {
    values.set("Модуль " + unit.position, unit.title);
    for (const item of unit.materials) {
      const label = "Материал " + unit.position + "." + item.position;
      values.set(label, item.title);
      values.set(label + " · текст", item.text_content ?? "");
      values.set(label + " · расшифровка", item.transcript ?? "");
      item.tests?.forEach((test, index) => {
        const name = label + " · тест " + (index + 1);
        values.set(
          name,
          test.title +
            (test.status === "draft" ? " (черновик)" : " (проверен)"),
        );
        test.questions.forEach((q, i) =>
          values.set(
            name + " · вопрос " + (i + 1),
            [
              q.text,
              ...q.options.map((o) => (o.is_correct ? "✓ " : "– ") + o.content),
            ].join("\n"),
          ),
        );
      });
      item.homework?.forEach((h, index) =>
        values.set(
          label + " · задание " + (index + 1),
          h.description + "\n" + new Date(h.deadline).toLocaleString("ru-RU"),
        ),
      );
    }
  }
  return values;
}

// Positions are unique within each parent, including for unsaved items without IDs.
export function Changes({
  local,
  other,
  otherName,
  localName = "Мой черновик",
  conflict = false,
}: {
  local: Content;
  other: Content;
  otherName: string;
  localName?: string;
  conflict?: boolean;
}) {
  const left = fields(local),
    right = fields(other);
  const changes = Array.from(new Set([...left.keys(), ...right.keys()])).filter(
    (key) => left.get(key) !== right.get(key),
  );
  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      {!changes.length && (
        <p>
          {replaceEqualDeep(local, other) === local
            ? "Снимки совпадают."
            : "Тексты совпадают. Различаются другие данные курса."}
        </p>
      )}
      {changes.map((name) => (
        <div key={name} className="space-y-2">
          <h3 className="font-semibold">{name}</h3>
          <div className="grid gap-2 sm-2:grid-cols-2">
            <div className="min-w-0 rounded-xl bg-base-raised p-3">
              <p className="text-base font-semibold text-dark-gray">
                {localName}
              </p>
              <p className="whitespace-pre-wrap">{left.get(name) || "Нет"}</p>
            </div>
            <div className="min-w-0 rounded-xl bg-primary-subtitle p-3">
              <p className="text-base font-semibold text-primary-hover">
                {otherName}
              </p>
              <p className="whitespace-pre-wrap">{right.get(name) || "Нет"}</p>
            </div>
          </div>
        </div>
      ))}
      <p className="text-base text-dark-gray">
        Сравниваются тексты и структура курса.{" "}
        {conflict
          ? "Загрузка черновика не изменит опубликованный курс."
          : "Восстановление также затрагивает файлы, оформление и настройки."}
      </p>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary-hover hover:underline">
          Посмотреть содержимое
        </summary>
        <Preview content={other} />
      </details>
    </div>
  );
}
