import { useRef, useState, useLayoutEffect, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { NativeSelect } from "@/src/shared/ui/native-select";
import { DraftFields } from "./draft-fields";
import { Editor } from "./question";
import { type Draft, type Item, Pending, useRead, useBank } from "./model";
const titles = {
  edit: "Изменить вопрос",
  create: "Новый вопрос",
  generate: "Генерация вопросов",
  build: "Собрать тест",
};
export type Mode = keyof typeof titles;
export type BankResult = { message: string } & (
  | { kind: "build" }
  | { kind: "create"; items: Item[] }
  | { kind: "change"; id: number; replacement?: Item }
);
export function BankForm({
  mode,
  item,
  selected,
  close,
}: {
  mode: Mode;
  item?: Item;
  selected: Item[];
  close: (result?: BankResult) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const [discard, setDiscard] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const removeRef = useRef<HTMLButtonElement>(null);
  const dirty = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [source, setSource] = useState("");
  const { request } = useBank();
  const build = mode === "build",
    generate = mode === "generate",
    needsDraft = build || generate;
  const draft = useRead<Draft>("draft", needsDraft);
  const missing =
    isAxiosError(draft.error) && draft.error.response?.status === 404;
  const materials =
    draft.data?.content.modules.flatMap((m) =>
      m.materials.map((a) => ({
        key: m.position + "-" + a.position,
        label:
          m.position + ". " + m.title + " / " + a.position + ". " + a.title,
        text: (a.text_content || a.transcript || "").trim(),
        module_position: m.position,
        material_position: a.position,
      })),
    ) ?? [];
  const target = materials.find((m) => m.key === source);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector("h2")?.focus();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    if (deleting)
      ref.current
        ?.querySelector<HTMLButtonElement>('[role="group"] button')
        ?.focus();
  }, [deleting]);
  useLayoutEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  function cancel() {
    if (busy) return;
    if (deleting) {
      setDeleting(false);
      removeRef.current?.focus();
      return;
    }
    if (dirty.current) setDiscard(true);
    else close();
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      if (needsDraft && isAxiosError(e) && e.response?.status === 409) {
        setConflict(true);
        setError(
          "Черновик изменился. Обновите его и заново выберите материал.",
        );
      } else setError(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (key: string) => String(f.get(key) ?? "").trim();
    const category = str("category"),
      difficulty = str("difficulty");
    const root = "question-bank";
    if (!build && !category) return setError("Введите категорию.");
    if (needsDraft) {
      if (!target || !draft.data || conflict) return;
      const origin = {
        module_position: target.module_position,
        material_position: target.material_position,
        expected_revision: draft.data.revision,
      };
      if (build) {
        if (!str("title")) return setError("Введите название теста.");
        return run(async () => {
          const saved = await request<Draft>(root + "/build-test", "POST", {
            ...origin,
            title: str("title"),
            question_ids: selected.map((q) => q.id),
            pass_threshold: +str("threshold"),
            time_limit_seconds: str("minutes") ? +str("minutes") * 60 : null,
            rules: {
              shuffle_questions: f.has("shuffle"),
              shuffle_options: f.has("shuffleOptions"),
              sample_size: +str("sample") || null,
            },
          });
          close({
            kind: "build",
            message: `Тест добавлен в черновик курса «${target.label}» · версия ${saved.revision}. Для учеников он пока не опубликован.`,
          });
        });
      }
      const type = str("types");
      return run(async () => {
        const rows = await request<Item[]>(root + "/generate", "POST", {
          ...origin,
          category,
          difficulty,
          num_questions: +str("count"),
          question_types: type === "both" ? ["single", "multiple"] : [type],
        });
        close({
          kind: "create",
          message:
            "Добавлено вопросов · " + rows.length + ". Проверьте ответы ИИ.",
          items: rows,
        });
      });
    }
    const correct = f.getAll("correct");
    const options = f.getAll("option").map((v, i) => ({
      content: String(v).trim(),
      is_correct: correct.includes(String(i)),
    }));
    if (!str("text") || options.some((o) => !o.content))
      return setError("Заполните вопрос и варианты ответов.");
    if (
      new Set(options.map((o) => o.content.toLowerCase())).size !==
      options.length
    )
      return setError("Варианты должны быть уникальны.");
    if (str("type") === "single" ? correct.length !== 1 : correct.length < 2)
      return setError("Проверьте число правильных ответов.");
    return run(async () => {
      const saved = await request<Item>(
        item ? root + "/" + item.id : root,
        item ? "PUT" : "POST",
        {
          category,
          difficulty,
          text: str("text"),
          type: str("type"),
          hint_text: str("hint_text") || null,
          options,
        },
      );
      const message = "Вопрос сохранён.";
      close(
        item
          ? { kind: "change", message, id: item.id, replacement: saved }
          : { kind: "create", message, items: [saved] },
      );
    });
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="bank-title"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        cancel();
      }}
      className="m-auto overscroll-contain max-h-[92dvh] w-[calc(100%-1rem)] max-w-xl rounded-2xl bg-white p-4 text-black backdrop:bg-black/40 sm:p-6"
    >
      {discard && (
        <UnsavedChangesDialog
          canSave={false}
          onCancel={() => setDiscard(false)}
          onDiscard={() => close()}
        />
      )}
      <form onSubmit={submit} onChange={() => (dirty.current = true)}>
        <fieldset
          disabled={busy}
          className="grid min-w-0 gap-4 [overflow-wrap:anywhere]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="bank-title" className="text-xl font-semibold" tabIndex={-1}>
              {titles[mode]}
            </h2>
            <Button
              type="button"
              variant="muted"
              onClick={cancel}
              aria-label="Закрыть"
            >
              ×
            </Button>
          </div>
          {!needsDraft ? (
            <Editor
              item={item}
              onOptionsChange={() => {
                dirty.current = true;
              }}
            />
          ) : (
            <>
              <DraftFields build={build} selected={selected} />
              {missing ? (
                <>
                  <p>Открытие черновика включит версионирование курса.</p>
                  <Button
                    type="button"
                    onClick={() =>
                      run(async () => {
                        await request("draft", "POST");
                        await draft.refetch();
                      })
                    }
                  >
                    Открыть черновик
                  </Button>
                </>
              ) : draft.isError || !draft.data ? (
                <Pending query={draft} />
              ) : materials.length ? (
                <>
                  <label>
                    Материал черновика · версия {draft.data.revision}
                    <NativeSelect
                      required
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                    >
                      <option value="">Выберите материал</option>
                      {materials.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                  {target && (
                    <p className="rounded-lg bg-base-raised p-3">
                      {target.label}
                      {generate && (
                        <span className="block">
                          {target.text.slice(0, 250) ||
                            "Нужен текст или расшифровка. Выберите другой материал."}
                        </span>
                      )}
                    </p>
                  )}
                </>
              ) : (
                <p>Добавьте материал в черновик курса.</p>
              )}
            </>
          )}
          {error && (
            <p
              ref={alert}
              tabIndex={-1}
              role="alert"
              className="scroll-my-12 text-danger"
            >
              {error}
            </p>
          )}
          {conflict && (
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                run(async () => {
                  setSource("");
                  await draft.refetch({ throwOnError: true });
                  setConflict(false);
                })
              }
            >
              Обновить черновик
            </Button>
          )}
          {busy && (
            <p role="status">
              {generate ? "Генерируем вопросы…" : "Сохраняем…"}
            </p>
          )}
          <Button
            type="submit"
            disabled={
              needsDraft &&
              (!target ||
                conflict ||
                draft.isError ||
                draft.isFetching ||
                (generate && !target.text))
            }
          >
            {build
              ? "Добавить в черновик"
              : generate
                ? "Сгенерировать"
                : "Сохранить"}
          </Button>
          <Button type="button" variant="secondary" onClick={cancel}>
            Отмена
          </Button>
          {item && (
            <>
              <Button
                ref={removeRef}
                type="button"
                variant="secondary"
                className="text-danger"
                aria-expanded={deleting}
                onClick={() => setDeleting(!deleting)}
              >
                Удалить вопрос
              </Button>
              {deleting && (
                <div
                  className="grid gap-2 rounded-xl bg-base-raised p-3"
                  role="group"
                  aria-label="Подтверждение удаления"
                >
                  <p role="alert">
                    Удалить вопрос из банка? Это действие нельзя отменить.
                  </p>
                  <Button type="button" variant="secondary" onClick={cancel}>
                    Оставить вопрос
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() =>
                      void run(async () => {
                        await request("question-bank/" + item.id, "DELETE");
                        close({
                          kind: "change",
                          message: "Вопрос удалён.",
                          id: item.id,
                        });
                      })
                    }
                  >
                    Да, удалить
                  </Button>
                </div>
              )}
            </>
          )}
        </fieldset>
      </form>
    </dialog>
  );
}
