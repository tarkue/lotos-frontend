import { Select } from "@/src/shared/ui/select";
import type { Course } from "./api";
export function CoursePicker({
  courses,
  value,
  onChange,
  filter = false,
  global = false,
  disabled = false,
  error,
}: {
  courses: Course[];
  value: string;
  onChange: (value: string) => void;
  filter?: boolean;
  global?: boolean;
  disabled?: boolean;
  error?: string;
}) {
  const id = filter ? "filter-course" : "post-course";
  const options = courses.map(({ id, title }) => ({
    value: String(id),
    label: title,
  }));
  if (filter) options.unshift({ value: "", label: "Все курсы" });
  if (global) options.unshift({ value: "global", label: "Всем в организации" });
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-sm/5 font-semibold">
        {filter ? "Курс" : "Кому показать"}
      </label>
      <Select
        isDisabled={disabled}
        blurInputOnSelect={false}
        inputId={id}
        instanceId={id}
        className="min-w-0"
        styles={{
          control: (base) => ({ ...base, minHeight: 44 }),
          option: (base) => ({
            ...base,
            minHeight: 44,
            display: "flex",
            alignItems: "center",
            overflowWrap: "anywhere",
          }),
        }}
        screenReaderStatus={({ count }) => "Найдено вариантов: " + count}
        ariaLiveMessages={{
          guidance: ({ context }) =>
            context === "menu"
              ? "Стрелки вверх и вниз перемещают по списку. Enter выбирает, Escape закрывает список."
              : "Введите название или нажмите стрелку вниз для выбора.",
          onChange: ({ label, labels }) =>
            label || labels.length
              ? "Выбрано: " + (label || labels.join(", "))
              : "",
          onFilter: ({ resultsMessage }) => resultsMessage,
          onFocus: ({ label, isAppleDevice }) => (isAppleDevice ? label : ""),
        }}
        placeholder="Выберите курс"
        noOptionsMessage={() => "Курсы не найдены"}
        aria-invalid={!!error}
        aria-errormessage={error ? "course-error" : undefined}
        options={options}
        value={options.find((option) => option.value === value) ?? null}
        onChange={(option) => {
          if (option) onChange(option.value);
        }}
      />
      {error && (
        <p id="course-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
