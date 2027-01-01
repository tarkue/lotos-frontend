import { ProgressBar } from "@/src/shared/ui/progress-bar";
import { isAxiosError } from "axios";
import { Button } from "@/src/shared/ui/button";
import { useId, useState } from "react";
import { Input } from "@/src/shared/ui/input";
import { NativeSelect } from "@/src/shared/ui/native-select";
import { Pending, useBank, useRead } from "./model";
import { testNumberSchema } from "./schema";

type Named = { id: number; title: string };
type Stats = {
  completed: number;
  average_score: number | null;
  pass_percent: number | null;
  hardest_questions: {
    question_id: number;
    text: string;
    shown: number;
    correct: number;
    success_percent: number;
  }[];
};
function DirectTest() {
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);
  const [id, setId] = useState(0);
  return (
    <>
      <p>
        Список тестов доступен редакторам курса. Откройте аналитику по номеру
        теста.
      </p>
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const result = testNumberSchema.safeParse(
            new FormData(e.currentTarget).get("test"),
          );
          setInvalid(!result.success);
          setId(result.success ? result.data : 0);
        }}
      >
        <Input
          label="Номер теста"
          name="test"
          inputMode="numeric"
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onChange={() => setInvalid(false)}
          required
        />
        {invalid && (
          <p role="alert" id={errorId} className="text-danger">
            Введите целый номер теста от 1 до 9 007 199 254 740 991.
          </p>
        )}
        <Button>Открыть аналитику</Button>
      </form>
      {!!id && <Results id={id} />}
    </>
  );
}
function Results({ id }: { id: number }) {
  const stats = useRead<Stats>(`tests/${id}/analytics`);
  const data = stats.data;
  if (!data) return <Pending query={stats} />;
  if (!data.completed)
    return <p role="status">Пока нет завершённых попыток.</p>;
  return (
    <>
      <div className="grid gap-3 rounded-2xl bg-white p-5 font-semibold sm-2:grid-cols-3">
        <p>Завершено попыток · {data.completed}</p>
        <p>Средний балл · {data.average_score ?? "—"}</p>
        <p>
          Прошли тест ·{" "}
          {data.pass_percent == null ? "—" : data.pass_percent + "%"}
        </p>
      </div>
      <h2 className="text-xl font-semibold">Сначала самые сложные</h2>
      {data.hardest_questions.map((q) => (
        <article
          key={q.question_id + ":" + q.text}
          className="min-w-0 space-y-3 rounded-2xl border border-base-border bg-white p-3 [overflow-wrap:anywhere] sm:p-4"
        >
          <h3 className="font-semibold">{q.text}</h3>
          <p>
            Верно · {q.correct} из {q.shown} ({q.success_percent}%)
          </p>
          <ProgressBar
            label="Доля верных ответов"
            percent={q.success_percent}
          />
        </article>
      ))}
    </>
  );
}
function ModuleTests({ path }: { path: string }) {
  const [page, setPage] = useState(1);
  const [id, setId] = useState(0);
  const query = useRead<{ tests: Named[]; total_pages: number }>(
    path + "?page_size=100&page=" + page,
  );
  if (isAxiosError(query.error) && query.error.response?.status === 403)
    return <DirectTest />;
  if (!query.data) return <Pending query={query} />;
  const { tests, total_pages } = query.data;
  return (
    <>
      {total_pages > 1 && (
        <label className="block">
          Страница тестов
          <NativeSelect
            value={page}
            onChange={(e) => {
              setId(0);
              setPage(+e.target.value);
            }}
          >
            {Array.from({ length: total_pages }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </NativeSelect>
        </label>
      )}
      {tests.length ? (
        <>
          <label className="block">
            Тест
            <NativeSelect value={id} onChange={(e) => setId(+e.target.value)}>
              <option value={0}>Выберите тест</option>
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} · №{t.id}
                </option>
              ))}
            </NativeSelect>
          </label>
          {!!id && <Results id={id} />}
        </>
      ) : (
        <p>В модуле пока нет тестов.</p>
      )}
    </>
  );
}
export function Analytics({
  query,
}: {
  query: ReturnType<typeof useRead<{ title: string; modules: Named[] }>>;
}) {
  const { course } = useBank();
  const path = "/teacher/courses/" + course;
  const [id, setId] = useState(0);
  if (isAxiosError(query.error) && query.error.response?.status === 403)
    return <DirectTest />;
  if (!query.data) return <Pending query={query} />;
  const modules = query.data.modules;
  if (!modules.length) return <p>В курсе пока нет модулей.</p>;
  const current = id || modules[0].id;
  return (
    <>
      <label className="block">
        Модуль
        <NativeSelect value={current} onChange={(e) => setId(+e.target.value)}>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </NativeSelect>
      </label>
      <ModuleTests
        key={current}
        path={path + "/modules/" + current + "/tests"}
      />
    </>
  );
}
