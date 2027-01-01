import { useEffect, useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Typography } from "@/src/shared/ui/typography";
import { Select } from "@/src/shared/ui/select";
import {
  invalidateVersionHistory,
  versionHistory,
} from "@/src/entity/course-version";
import { themeApi } from "./api";

export function ThemeHistory({ id, userId }: { id: number; userId: number }) {
  const client = themeApi(id);
  const access = useQuery({
    queryKey: ["theme-history-access", userId, id],
    queryFn: client.canRestore,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const publications = useQuery({
    ...versionHistory(userId, id),
    enabled: access.data === true,
  });
  // A disabled observer can still receive data from the course picker.
  const history = access.data ? publications : access;
  const versions = access.data ? publications.data : undefined;
  // Remember only the selected publication. A draft revision always needs a fresh check.
  const cache = useQueryClient();
  const selectionKey = ["theme-version", id, userId];
  const { data: version = 0 } = useQuery<number>({
    queryKey: selectionKey,
    queryFn: skipToken,
  });
  const [revision, setRevision] = useState<number>();
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const action = useRef<HTMLButtonElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (busy || !feedback.current) return;
    if (
      document.activeElement !== document.body &&
      document.activeElement !== action.current
    )
      return;
    if (document.activeElement === document.body) action.current?.focus();
    feedback.current.scrollIntoView({ block: "nearest" });
  }, [busy, revision, missing, error, message]);
  const selected = versions?.find((v) => v.id === version);
  const options = versions?.map((v) => ({
    label: "Версия " + v.number + (v.message ? " · " + v.message : ""),
    value: String(v.id),
  }));
  function choose(id: number) {
    cache.setQueryData(selectionKey, id);
    setRevision(undefined);
    setMessage("");
    setError("");
    setMissing(false);
  }
  async function act() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (revision) {
        const restored = await client.restore(version, revision);
        setMessage(
          `Оформление восстановлено в черновике из версии ${selected.number} (редакция ${restored.revision}). Опубликовать черновик для учеников может администратор.`,
        );
        setRevision(undefined);
      } else {
        const draft = await client.draft(missing);
        if (missing) void invalidateVersionHistory(cache, userId, id);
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
            ? "Черновик изменился. Проверьте его ещё раз перед восстановлением."
            : getApiErrorMessage(e),
        );
        setRevision(undefined);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      aria-labelledby="history-title"
      className="space-y-3 rounded-xl bg-white p-[16px]"
    >
      <Typography.Subtitle component="h2" id="history-title">
        История оформления
      </Typography.Subtitle>
      {history.isPending ? (
        <p role="status">Загружаем версии…</p>
      ) : history.isError ? (
        <>
          <p role="alert" className="text-red [overflow-wrap:anywhere]">
            {getApiErrorMessage(history.error)}
          </p>
          <Button
            variant="secondary"
            className="h-auto min-h-11 max-w-full whitespace-normal px-[12px]"
            onClick={() => history.refetch()}
          >
            Повторить
          </Button>
        </>
      ) : !access.data ? (
        <p>Восстановление темы недоступно на вашем тарифе.</p>
      ) : !versions?.length ? (
        <p>Пока нет опубликованных версий.</p>
      ) : (
        <>
          <p className="text-[length:1rem] text-dark-gray">
            Восстановите тему из версии курса в черновик. Учеников это не
            затронет.
          </p>
          <div className="flex flex-col gap-3 @min-[38rem]:flex-row @min-[38rem]:items-start">
            <div className="min-w-0 flex-1 space-y-2">
              <Select
                aria-label="Версия для восстановления оформления"
                instanceId="theme-version"
                placeholder="Выберите версию"
                isDisabled={busy}
                isSearchable={false}
                blurInputOnSelect={false}
                screenReaderStatus={({ count }) => "Всего версий — " + count}
                ariaLiveMessages={{
                  guidance: ({ context }) =>
                    context === "menu"
                      ? "Стрелки перемещают по списку. Enter выбирает версию, Escape закрывает список."
                      : "Нажмите стрелку вниз для выбора версии.",
                  onFilter: ({ resultsMessage }) => resultsMessage,
                  onChange: ({ label }) => (label ? "Выбрана " + label : ""),
                  onFocus: ({ label, isAppleDevice }) =>
                    isAppleDevice ? label : "",
                }}
                menuPlacement="bottom"
                menuShouldScrollIntoView
                options={options}
                value={
                  options?.find((o) => o.value === String(version)) ?? null
                }
                onChange={(option) => choose(Number(option?.value))}
                styles={{
                  control: (base) => ({
                    ...base,
                    minHeight: 48,
                    paddingInline: 12,
                  }),
                  // Leave room for the fixed header and a two-line control.
                  menuList: (base) => ({
                    ...base,
                    maxHeight:
                      "min(24rem, 100dvh - var(--header-height) - 5rem)",
                  }),
                  singleValue: (base) => ({ ...base, whiteSpace: "normal" }),
                  option: (base) => ({
                    ...base,
                    minHeight: 44,
                    paddingInline: 8,
                    overflowWrap: "anywhere",
                  }),
                }}
                formatOptionLabel={(option, { context }) =>
                  context === "value" && selected
                    ? "Версия " + selected.number
                    : option.label
                }
              />
              {selected?.message && (
                <p className="text-[length:1rem] text-dark-gray [overflow-wrap:anywhere]">
                  {selected.message}
                </p>
              )}
              {missing && !error && (
                <p
                  ref={feedback}
                  className="scroll-mt-24 scroll-mb-4"
                  role="status"
                >
                  Черновика нет. При открытии курс перейдёт на работу с
                  версиями.
                </p>
              )}
              {revision && (
                <p
                  ref={feedback}
                  className="scroll-mt-24 scroll-mb-4"
                  role="status"
                >
                  Заменить тему черновика (редакция {revision}) темой из версии{" "}
                  {selected?.number}?
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                ref={action}
                className="max-w-full h-auto min-h-12 whitespace-normal px-[12px] focus:outline-2 focus:outline-offset-2 focus:outline-primary-hover"
                variant="secondary"
                disabled={!selected}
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
                  className="h-auto max-w-full min-h-12 whitespace-normal px-[12px]"
                  disabled={busy}
                  onClick={() => {
                    choose(version);
                    action.current?.focus();
                  }}
                >
                  Отмена
                </Button>
              )}
            </div>
          </div>
          {error && (
            <p
              ref={feedback}
              role="alert"
              className="scroll-mt-24 scroll-mb-4 text-red [overflow-wrap:anywhere]"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              ref={feedback}
              className="scroll-mt-24 scroll-mb-4"
              role="status"
            >
              {message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
