import { marks, panel, when, type Change } from "./model";
const fields: Record<string, string> = {
  topic: "Тема",
  starts_at: "Начало",
  timezone: "Часовой пояс",
  student_id: "Ученик",
  session_id: "Занятие",
  status: "Отметка",
  value: "Баллы",
  comment: "Комментарий",
  deleted_at: "Удалено",
};
function format(key: string, value: unknown) {
  if (value == null) return "—";
  if (key === "status") return marks[value as keyof typeof marks];
  if (key.endsWith("_at")) return when(String(value));
  return String(value);
}
export function HistoryCard({
  change: c,
  names,
  topics,
}: {
  change: Change;
  names?: Map<number, string>;
  topics?: Map<number, string>;
}) {
  function describe(key: string, value: unknown) {
    if (typeof value === "number") {
      if (key === "student_id") return names?.get(value) ?? "Ученик №" + value;
      if (key === "session_id")
        return topics?.get(value) ?? "Занятие №" + value;
    }
    return format(key, value);
  }
  return (
    <article className={panel}>
      <p className="text-sm text-dark-gray">
        {when(c.changed_at)} ·{" "}
        {c.actor_id ? "Автор №" + c.actor_id : "Автор неизвестен"}
      </p>
      <h2 className="text-lg font-semibold">
        {
          { session: "Занятие", attendance: "Посещаемость", grade: "Оценка" }[
            c.entity_type
          ]
        }{" "}
        №{c.record_id} ·{" "}
        {
          { create: "Создание", update: "Изменение", delete: "Удаление" }[
            c.action
          ]
        }
      </h2>
      {(["student_id", "session_id"] as const).map((key) => {
        const value = c.after?.[key];
        return value != null && value === c.before?.[key] ? (
          <p key={key}>{describe(key, value)}</p>
        ) : null;
      })}
      {Object.entries(fields)
        .filter(
          ([k]) =>
            c.before?.[k] !== c.after?.[k] &&
            (c.before?.[k] != null || c.after?.[k] != null),
        )
        .map(([k, label]) => (
          <div
            key={k}
            className="grid gap-1 border-t border-base-border pt-2 sm-2:grid-cols-2"
          >
            <h3 className="font-semibold sm-2:col-span-2">{label}</h3>
            <p>Было · {describe(k, c.before?.[k])}</p>
            <p>Стало · {describe(k, c.after?.[k])}</p>
          </div>
        ))}
    </article>
  );
}
