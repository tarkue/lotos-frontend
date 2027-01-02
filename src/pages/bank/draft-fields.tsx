import { Disclosure } from "@/src/shared/ui/disclosure";
import { Input } from "@/src/shared/ui/input";
import { SelectField } from "@/src/shared/ui/select/field";
import { answerTypes, QuestionInput } from "./question-fields";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { type Item } from "./model";
import { Classification, type QuestionFieldProps } from "./question";
export function DraftFields({
  build,
  selected,
  disabled,
  onEdit,
}: QuestionFieldProps & {
  build: boolean;
  selected: Item[];
}) {
  return build ? (
    <>
      <Disclosure searchable label={`Выбрано вопросов · ${selected.length}`}>
        <ol className="list-decimal pl-6">
          {selected.map((q) => (
            <li key={q.id}>{q.text}</li>
          ))}
        </ol>
      </Disclosure>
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
      <Classification disabled={disabled} onEdit={onEdit} />
      <QuestionInput
        label="Количество вопросов (3–20)"
        required
        type="number"
        name="count"
        min={3}
        max={20}
        defaultValue={5}
      />
      <SelectField
        label="Типы вопросов"
        name="types"
        options={[{ value: "both", label: "Оба типа" }, ...answerTypes]}
        initial="both"
        disabled={disabled}
        onChange={onEdit}
      />
    </>
  );
}
