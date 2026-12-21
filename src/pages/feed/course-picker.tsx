import type { Course } from "./api";
export function CoursePicker({
  courses,
  value,
  onChange,
  filter = false,
  global = false,
  invalid = false,
}: {
  courses: Course[];
  value: string;
  onChange: (value: string) => void;
  filter?: boolean;
  global?: boolean;
  invalid?: boolean;
}) {
  const id = filter ? "filter-course" : "post-course";
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-sm/5 font-semibold">
        {filter ? "Курс" : "Кому показать"}
      </label>
      <select
        className="min-h-12 w-full min-w-0 rounded-lg border border-base-border bg-white px-3 focus:outline-primary-hover"
        id={id}
        aria-invalid={invalid}
        aria-describedby={invalid ? "course-error" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {global && <option value="global">Всем в организации</option>}
        {!global && (
          <option disabled={!filter} value="">
            {filter ? "Все курсы" : "Выберите курс"}
          </option>
        )}
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </select>
      {invalid && (
        <p id="course-error" role="alert">
          Выберите курс
        </p>
      )}
    </div>
  );
}
