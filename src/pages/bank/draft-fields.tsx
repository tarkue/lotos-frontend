import { field, type Item } from "./model";
import { Classification } from "./question";
export function DraftFields({
  build,
  selected,
}: {
  build: boolean;
  selected: Item[];
}) {
  return build ? (
    <>
      <details>
        <summary className="cursor-pointer py-2">
          Выбрано вопросов · {selected.length}
        </summary>
        <ol className="list-decimal pl-6">
          {selected.map((q) => (
            <li key={q.id}>{q.text}</li>
          ))}
        </ol>
      </details>
      <label>
        Название теста
        <input className={field} name="title" maxLength={255} required />
      </label>
      <label>
        Проходной балл, %
        <input
          className={field}
          type="number"
          name="threshold"
          min={0}
          max={100}
          defaultValue={70}
          required
        />
      </label>
      <label>
        Время в минутах
        <input
          className={field}
          type="number"
          name="minutes"
          min={1}
          max={10080}
          placeholder="Без ограничения"
        />
      </label>
      <label>
        Вопросов в попытке
        <input
          className={field}
          type="number"
          name="sample"
          min={1}
          max={selected.length}
          placeholder={"Все · " + selected.length}
        />
      </label>
      <label className="flex min-h-11 items-center gap-2">
        <input
          className="size-5 shrink-0 accent-primary"
          type="checkbox"
          name="shuffle"
        />{" "}
        Перемешать вопросы
      </label>
      <label className="flex min-h-11 items-center gap-2">
        <input
          className="size-5 shrink-0 accent-primary"
          type="checkbox"
          name="shuffleOptions"
        />{" "}
        Перемешать варианты
      </label>
    </>
  ) : (
    <>
      <Classification />
      <label>
        Количество вопросов (3–20)
        <input
          className={field}
          required
          type="number"
          name="count"
          min={3}
          max={20}
          defaultValue={5}
        />
      </label>
      <label>
        Типы вопросов
        <select name="types" className={field}>
          <option value="both">Оба типа</option>
          <option value="single">Один ответ</option>
          <option value="multiple">Несколько ответов</option>
        </select>
      </label>
    </>
  );
}
