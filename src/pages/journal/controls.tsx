import { handleSelectEscape } from "@/src/shared/ui/select/escape";
import { ZodError } from "zod";
import { Button } from "@/src/shared/ui/button";
import { NativeDialog, UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { getApiErrorMessage } from "@/src/shared/api";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import {
  createContext,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { panel, dialogStyle, useJournal, type List } from "./model";

export function Results<T>({
  query,
  go,
  children,
  empty,
}: {
  query: UseQueryResult<List<T>>;
  go: (page: number) => void;
  children: (rows: T[]) => ReactNode;
  empty: ReactNode;
}) {
  const results = useRef<HTMLElement>(null);
  const nextPage = useRef<number | null>(null);
  function navigate(page: number) {
    nextPage.current = page;
    go(page);
  }
  useLayoutEffect(() => {
    if (query.data && nextPage.current === query.data.page) {
      results.current?.focus();
      nextPage.current = null;
    }
  }, [query.data]);
  if (query.isLoadingError)
    return (
      <div className={panel}>
        <p role="alert">
          {getApiErrorMessage(query.error, "Не удалось загрузить данные")}
        </p>
        <Button variant="secondary" onClick={() => query.refetch()}>
          Повторить
        </Button>
      </div>
    );
  if (!query.data) return <p role="status">Загрузка…</p>;
  const { items, page, total_pages } = query.data;
  return (
    <section
      ref={results}
      aria-label={"Страница " + page}
      tabIndex={-1}
      className="space-y-2 rounded-xl focus-visible:outline-2 focus-visible:outline-primary-hover"
    >
      {query.isRefetchError && (
        <p role="alert">
          Не удалось обновить данные. Показана предыдущая версия.
        </p>
      )}
      {items.length ? children(items) : typeof empty === "string" ? (
        <p className={panel}>{empty}</p>
      ) : empty}
      {(page > 1 || total_pages > 1) && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            disabled={page === 1}
            onClick={() => navigate(page - 1)}
          >
            Назад
          </Button>
          <span>
            {page} / {Math.max(page, total_pages)}
          </span>
          <Button
            variant="secondary"
            disabled={page >= total_pages}
            onClick={() => navigate(page + 1)}
          >
            Далее
          </Button>
        </div>
      )}
    </section>
  );
}

type ActionProps = {
  title: string;
  label?: string;
  subject?: string;
  danger?: boolean;
  primary?: boolean;
  children: ReactNode;
  path: string;
  method: "POST" | "PATCH" | "PUT" | "DELETE";
  payload?: (data: FormData) => unknown;
  disabled?: boolean;
  onSaved?: () => void;
};
export function Action({
  title,
  label,
  subject,
  danger,
  primary,
  children,
  path,
  method,
  payload,
  disabled,
  onSaved,
}: ActionProps) {
  // Keep uncontrolled fields and their PATCH comparison on the same revision.
  const [draft, setDraft] = useState<Pick<
    ActionProps,
    "children" | "payload"
  > | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState("");
  return (
    <>
      <Button
        ref={trigger}
        aria-label={subject ? (label ?? title) + " · " + subject : undefined}
        className="max-w-full px-3 h-auto min-h-10 whitespace-normal"
        variant={primary ? "primary" : danger ? "danger" : "muted"}
        onClick={() => {
          setNotice("");
          setDraft({ children, payload });
        }}
        disabled={disabled}
      >
        {label ?? title}
      </Button>
      {draft && (
        <Editor
          {...{ title, danger, path, method }}
          onSaved={() => {
            // The dialog closes before the refresh. Respect focus moved in the meantime.
            const active = document.activeElement;
            if (active === trigger.current || active === document.body) onSaved?.();
          }}
          payload={method === "PATCH" ? draft.payload : payload}
          close={(saved) => {
            setDraft(null);
            if (saved) setNotice("Сохранено");
          }}
        >
          {method === "PATCH" ? draft.children : children}
        </Editor>
      )}
      {notice && (
        <span role="status" className="text-green">
          {notice}
        </span>
      )}
    </>
  );
}
export const MarkDirty = createContext<() => void>(() => {});
function Editor({
  title,
  danger,
  children,
  path,
  method,
  payload,
  close,
  onSaved,
}: ActionProps & { close: (saved: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    form = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(false),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { request, key } = useJournal();
  const cache = useQueryClient();
  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function cancel() {
    if (!busy) {
      if (dirty) setConfirm(true);
      else close(false);
    }
  }
  async function save(data: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const body = payload?.(data);
      if (method === "PATCH" && body && Object.keys(body).length === 0) {
        close(false);
        return;
      }
      await request(path, method, body);
      close(true);
      const resource = path.includes("/attendance")
        ? path.split("/").slice(0, 3).join("/")
        : path.split("/")[0];
      await cache.invalidateQueries({ queryKey: [...key, resource] });
      onSaved?.();
    } catch (e) {
      setError(
        e instanceof ZodError
          ? "Проверьте введённые данные."
          : getApiErrorMessage(e, "Не удалось сохранить изменения"),
      );
      setBusy(false);
    }
  }
  return (
    <NativeDialog
      onBackdrop={cancel}
      aria-label={title}
      ref={dialog}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        cancel();
      }}
      className={dialogStyle + " max-w-lg [overflow-wrap:anywhere]"}
    >
      <form
        ref={form}
        className="space-y-4"
        onChange={() => setDirty(true)}
        onKeyDownCapture={(event) => handleSelectEscape(event, cancel)}
        onSubmit={(e) => {
          e.preventDefault();
          void save(new FormData(e.currentTarget));
        }}
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <MarkDirty.Provider value={() => setDirty(true)}>
            {children}
          </MarkDirty.Provider>
        </fieldset>
        {error && (
          <p className="text-red" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={cancel}
            disabled={busy}
          >
            Отмена
          </Button>
          <Button
            type="submit"
            loading={busy}
            variant={danger ? "danger" : "primary"}
          >
            {danger
              ? "Удалить"
              : method === "PUT"
                ? "Подтвердить"
                : "Сохранить"}
          </Button>
        </div>
      </form>
      {confirm && (
        <UnsavedChangesDialog
          canSave={!busy}
          onCancel={() => setConfirm(false)}
          onDiscard={() => close(false)}
          onSave={() => {
            setConfirm(false);
            form.current?.requestSubmit();
          }}
        />
      )}
    </NativeDialog>
  );
}
