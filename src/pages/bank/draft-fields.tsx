import { Input } from "@/src/shared/ui/input";
import { NativeSelect } from "@/src/shared/ui/native-select";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { type Item } from "./model";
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
      <Input label="Название теста" name="title" maxLength={255} required />
      <Input
        label="Проходной балл, %"
        type="number"
        name="threshold"
        min={0}
        max={100}
        defaultValue={70}
        required
      />
      <Input
        label="Время в минутах"
        type="number"
        name="minutes"
        min={1}
        max={10080}
        placeholder="Без ограничения"
      />
      <Input
        label="Вопросов в попытке"
        type="number"
        name="sample"
        min={1}
        max={selected.length}
        placeholder={"Все · " + selected.length}
      />
      <CheckboxField
        name="shuffle"
        field={
          <span className="flex min-h-11 items-center">Перемешать вопросы</span>
        }
      />
      <CheckboxField
        name="shuffleOptions"
        field={
          <span className="flex min-h-11 items-center">
            Перемешать варианты
          </span>
        }
      />
    </>
  ) : (
    <>
      <Classification />
      <Input
        label="Количество вопросов (3–20)"
        required
        type="number"
        name="count"
        min={3}
        max={20}
        defaultValue={5}
      />
      <label>
        Типы вопросов
        <NativeSelect name="types">
          <option value="both">Оба типа</option>
          <option value="single">Один ответ</option>
          <option value="multiple">Несколько ответов</option>
        </NativeSelect>
      </label>
    </>
  );
}
