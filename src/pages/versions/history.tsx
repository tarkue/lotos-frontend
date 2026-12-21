import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Preview } from "./editor";
import { action, field, panel, type Content, type Version } from "./model";
export function ReleaseDialog({
  confirm,
  revision,
  cancel,
  release,
}: {
  confirm: Version | "publish";
  revision: number;
  cancel: () => void;
  release: (message: string) => void;
}) {
  const [message, setMessage] = useState("");
  return (
    <dialog
      aria-labelledby="release-title"
      className="m-auto w-[min(92vw,440px)] rounded-2xl p-5 backdrop:bg-black/40"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onClose={() => {
        cancel();
      }}
    >
      <div className="space-y-4">
        <h2 className="text-xl font-semibold" id="release-title">
          {confirm === "publish"
            ? "Опубликовать ревизию " + revision + "?"
            : "Восстановить версию " + confirm.number + "?"}
        </h2>
        <p>
          {confirm === "publish"
            ? "Ученики увидят содержимое черновика."
            : "Выбранная версия заменит черновик и сразу станет доступна ученикам."}
        </p>
        <label className="block">
          Комментарий
          <textarea
            className={field}
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={(e) => e.currentTarget.closest("dialog")?.close()}
          >
            Отмена
          </Button>
          <Button className={action} onClick={() => release(message)}>
            {confirm === "publish"
              ? "Опубликовать"
              : "Восстановить и опубликовать"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
export function History({
  history,
  admin,
  locked,
  root,
  setConfirm,
  run,
}: {
  history: UseQueryResult<Version[]>;
  admin: boolean;
  locked: boolean;
  root: string;
  setConfirm: (v: Version) => void;
  run: (job: () => Promise<void>) => void;
}) {
  const [preview, setPreview] = useState<{
    version: Version;
    content: Content;
  }>();
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">История публикаций</h2>
      {history.isPending ? (
        <p>Загрузка…</p>
      ) : history.isError ? (
        <>
          <p role="alert">{getApiErrorMessage(history.error)}</p>
          <Button onClick={() => history.refetch()}>Повторить</Button>
        </>
      ) : !history.data.length ? (
        <p>Публикаций пока нет.</p>
      ) : (
        history.data.map((v) => (
          <article
            key={v.id}
            className="space-y-2 border-t border-base-border pt-3"
          >
            <h3 className="font-semibold">Версия {v.number}</h3>
            <p>{new Date(v.created_at).toLocaleString("ru-RU")}</p>
            <p>{v.message}</p>
            {v.restored_from && (
              <p>
                Восстановлена из{" "}
                {history.data.find((item) => item.id === v.restored_from)
                  ?.number ?? "архива"}
              </p>
            )}
            <Button
              className={action}
              variant="secondary"
              aria-expanded={preview?.version.id === v.id}
              onClick={() =>
                preview?.version.id === v.id
                  ? setPreview(undefined)
                  : run(async () =>
                      setPreview({
                        version: v,
                        content: await api.request<Content>({
                          url: root + "/versions/" + v.id,
                        }),
                      }),
                    )
              }
            >
              {preview?.version.id === v.id ? "Скрыть" : "Посмотреть"} версию{" "}
              {v.number}
            </Button>
            {preview?.version.id === v.id && (
              <>
                <Preview content={preview.content} />
                {admin && (
                  <Button
                    className={action}
                    disabled={locked}
                    onClick={() => setConfirm(v)}
                  >
                    Восстановить версию {v.number}
                  </Button>
                )}
              </>
            )}
          </article>
        ))
      )}
    </section>
  );
}
