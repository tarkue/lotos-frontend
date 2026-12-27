import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/src/shared/ui/button";
import { TextArea } from "@/src/shared/ui/textarea";
import { Typography } from "@/src/shared/ui/typography";
import { SectionLink } from "./section-link";
import { action, panel, type Version } from "./model";

export function Alert({ children }: { children: React.ReactNode }) {
  const target = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    target.current?.focus({ preventScroll: true });
    target.current?.scrollIntoView({ block: "center" });
  }, [children]);
  return (
    <p
      ref={target}
      tabIndex={-1}
      role="alert"
      className="scroll-mt-24 rounded-xl bg-status-error p-3 text-red"
    >
      {children}
    </p>
  );
}

export function ReleaseDialog({
  confirm,
  revision,
  cancel,
  release,
  busy,
  error,
  initialMessage,
}: {
  confirm: Version | "publish";
  revision: number;
  cancel: () => void;
  release: (message: string) => void;
  busy: boolean;
  error?: string;
  initialMessage?: string;
}) {
  const [message, setMessage] = useState(initialMessage ?? "");
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const publishing = confirm === "publish";
  return (
    <dialog
      ref={dialog}
      aria-labelledby="release-title"
      aria-describedby="release-description"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100dvw-2rem)] max-w-lg space-y-4 rounded-3xl bg-base p-5 text-black backdrop:bg-modal backdrop:backdrop-blur-xs sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) cancel();
      }}
    >
      <Typography.Title id="release-title">
        {publishing
          ? "Опубликовать ревизию " + revision + "?"
          : "Восстановить версию " + confirm.number + "?"}
      </Typography.Title>
      <p id="release-description">
        {publishing
          ? "Ученики увидят содержимое черновика."
          : "Выбранная версия заменит черновик и сразу станет доступна ученикам. Текущая публикация останется в истории."}
      </p>
      <TextArea
        label="Комментарий"
        rows={3}
        maxLength={500}
        value={message}
        disabled={busy}
        onChange={(e) => setMessage(e.target.value)}
      />
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <Button variant="secondary" onClick={cancel} disabled={busy}>
          Отмена
        </Button>
        <Button
          className={action}
          onClick={() => release(message)}
          loading={busy}
        >
          {publishing ? "Опубликовать" : "Восстановить и опубликовать"}
        </Button>
      </div>
    </dialog>
  );
}

export function History({
  versions,
  error,
  retry,
  compare,
  selected,
}: {
  versions?: Version[];
  error?: string;
  retry: () => void;
  compare: (v: Version, button: HTMLButtonElement) => void;
  selected?: number;
}) {
  return (
    <section
      id="history"
      tabIndex={-1}
      aria-labelledby="history-heading"
      className={panel + " min-[1200px]:col-start-2"}
    >
      <Typography.Subtitle component="h2" id="history-heading">
        История публикаций
      </Typography.Subtitle>
      {error ? (
        <>
          <p role="alert" className="text-red">
            {error}
          </p>
          <Button variant="secondary" onClick={retry}>
            Повторить
          </Button>
        </>
      ) : !versions ? (
        <p role="status">Загрузка истории…</p>
      ) : !versions.length ? (
        <p className="text-dark-gray">Публикаций пока нет.</p>
      ) : (
        versions.map((v) => (
          <article
            key={v.id}
            className="space-y-2 border-t border-base-border pt-4"
          >
            <h3 className="font-semibold">Версия {v.number}</h3>
            <time
              className="block text-sm text-dark-gray"
              dateTime={v.created_at}
            >
              {new Date(v.created_at).toLocaleString("ru-RU", {
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
            {v.message && <p>{v.message}</p>}
            {v.restored_from && (
              <p>
                Восстановлена из{" "}
                {versions.find((item) => item.id === v.restored_from)?.number ??
                  "архива"}
              </p>
            )}
            <Button
              className={action + " w-full sm:w-auto min-[1200px]:w-full"}
              variant="secondary"
              aria-expanded={selected === v.id}
              onClick={(e) => compare(v, e.currentTarget)}
            >
              Сравнить версию {v.number}
            </Button>
          </article>
        ))
      )}
      <SectionLink target="draft">
        <ArrowUp size={18} aria-hidden />К черновику
      </SectionLink>
    </section>
  );
}
