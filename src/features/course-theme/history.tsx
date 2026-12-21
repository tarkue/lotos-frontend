import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { themeApi } from "./api";

export function ThemeHistory({ id }: { id: number }) {
  const client = themeApi(id);
  const history = useQuery({
    queryKey: ["theme-history", id],
    queryFn: client.history,
    retry: false,
    gcTime: 0,
  });
  const [version, setVersion] = useState(0);
  const [revision, setRevision] = useState<number>();
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function act() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (revision) {
        await client.restore(version, revision);
        setMessage(
          "Оформление восстановлено в черновике. Опубликовать черновик для учеников может администратор.",
        );
        setRevision(undefined);
      } else {
        const draft = await client.draft(missing);
        setMissing(false);
        setRevision(draft.revision);
      }
    } catch (e) {
      if (
        !revision &&
        !missing &&
        isAxiosError(e) &&
        e.response?.status === 404 &&
        e.response.data?.detail === "Open a course draft first"
      )
        setMissing(true);
      else {
        setError(
          isAxiosError(e) && e.response?.status === 409
            ? "Черновик изменился. Проверьте его и повторите выбор версии."
            : getApiErrorMessage(e),
        );
        setRevision(undefined);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-2xl bg-white p-4 sm:p-6">
      <h2 className="text-lg/6 font-semibold">Оформление из версии</h2>
      {history.isPending ? (
        <p>Загружаем версии…</p>
      ) : history.isError ? (
        <>
          <p role="alert">{getApiErrorMessage(history.error)}</p>
          <Button variant="secondary" onClick={() => history.refetch()}>
            Повторить
          </Button>
        </>
      ) : !history.data ? (
        <p>Восстановление темы недоступно на вашем тарифе.</p>
      ) : !history.data.length ? (
        <p>Пока нет опубликованных версий.</p>
      ) : (
        <>
          <p>
            Заменится только оформление в черновике. Опубликованный курс
            останется прежним.
          </p>
          <select
            aria-label="Версия курса"
            className="h-12 w-full focus:outline-2 focus:outline-primary-hover rounded-lg border border-base-border px-3"
            disabled={busy}
            value={version}
            onChange={(e) => {
              setVersion(Number(e.target.value));
              setRevision(undefined);
              setMessage("");
              setError("");
              setMissing(false);
            }}
          >
            <option value={0}>Выберите версию</option>
            {history.data.map((v) => (
              <option key={v.id} value={v.id}>
                Версия {v.number} · {v.message}
              </option>
            ))}
          </select>
          {missing && (
            <p>
              Черновика нет. При открытии курс перейдёт на работу с версиями.
            </p>
          )}
          {revision && (
            <p>
              Заменить тему черновика (редакция {revision}) выбранной версией?
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              className="max-w-full whitespace-normal px-3 focus:outline-2 focus:outline-offset-2 focus:outline-primary-hover"
              variant="secondary"
              disabled={!version}
              loading={busy}
              onClick={act}
            >
              {revision
                ? "Восстановить в черновик"
                : missing
                  ? "Открыть черновик"
                  : "Проверить черновик"}
            </Button>
            {(revision || missing) && (
              <Button
                variant="muted"
                disabled={busy}
                onClick={() => {
                  setRevision(undefined);
                  setMissing(false);
                }}
              >
                Отмена
              </Button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          <p role="status">{message}</p>
        </>
      )}
    </section>
  );
}
