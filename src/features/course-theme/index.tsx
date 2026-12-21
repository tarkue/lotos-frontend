"use client";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { useRouter } from "next/navigation";
import { Typography } from "@/src/shared/ui/typography";
import { Input } from "@/src/shared/ui/input";
import Link from "next/link";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { themeApi, logoUrl, type Theme } from "./api";
import { contrast, hex, type Palette } from "./palette";
import { ThemePreview } from "./preview";
import { ThemeHistory } from "./history";

export { ThemePreview };
type Props = { id: number; title: string };
function useTheme(id: number) {
  return useQuery({
    queryKey: ["course-theme", id],
    queryFn: themeApi(id).read,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
export function PublishedTheme({ id, title }: Props) {
  const { data } = useTheme(id);
  if (!data || data.is_default)
    return (
      <Typography.Title className="w-full text-wrap">{title}</Typography.Title>
    );
  return (
    <ThemePreview
      preview={false}
      title={title}
      palette={data.palette}
      logo={logoUrl(data)}
    />
  );
}

export function ThemeEditor(props: Props) {
  const theme = useTheme(props.id);
  if (theme.isPending) return <p role="status">Загружаем оформление…</p>;
  if (!theme.data)
    return (
      <>
        <p role="alert">{getApiErrorMessage(theme.error)}</p>
        <Button onClick={() => theme.refetch()}>Повторить</Button>
      </>
    );
  return (
    <>
      <Editor {...props} theme={theme.data} />
      <ThemeHistory id={props.id} />
    </>
  );
}

const uploads = new WeakMap<File, number>();
async function uploadLogo(file: File) {
  const existing = uploads.get(file);
  if (existing) return existing;
  const { id } = await api.teacher.uploadFile(file);
  uploads.set(file, id);
  return id;
}

const labels = { primary: "Основной", background: "Фон", accent: "Акцент" };
const keys = Object.keys(labels) as (keyof Palette)[];
function Editor({ id, title, theme }: Props & { theme: Theme }) {
  const router = useRouter();
  const cache = useQueryClient();
  const { user } = useAuth();
  const draftKey = ["theme-input", id, user?.id];
  const [saved] = useState(() =>
    cache.getQueryData<{ palette: Palette; file?: File; remove: boolean }>(
      draftKey,
    ),
  );
  const [palette, setPalette] = useState(saved?.palette ?? theme.palette);
  const [file, setFile] = useState<File | undefined>(saved?.file);
  const [remove, setRemove] = useState(saved?.remove ?? false);
  const [local, setLocal] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // Allocate a fresh URL when returning through browser history.
    const frame = requestAnimationFrame(() => setLocal(url));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [file]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    saved ? "Восстановлены несохранённые изменения." : "",
  );
  const [leave, setLeave] = useState("");
  const href = `/catalog/courses/${id}`;
  const logo = local || (remove ? null : logoUrl(theme));
  const dirty =
    !!file || remove || keys.some((k) => palette[k] !== theme.palette[k]);
  const validHex = keys.every((k) => hex.test(palette[k]));
  function problem(key: keyof Palette) {
    if (!hex.test(palette[key])) return "Введите HEX, например #1D4ED8";
    if (key === "background" || !hex.test(palette.background)) return "";
    const ratio = contrast(palette[key], palette.background);
    return ratio < 4.5
      ? `Контраст с фоном ${Math.floor(ratio * 100) / 100}:1. Нужно не менее 4,5:1.`
      : "";
  }
  const valid = !keys.some(problem);
  useEffect(() => {
    const key = ["theme-input", id, user?.id];
    if (!user) return;
    if (dirty) cache.setQueryData(key, { palette, file, remove });
    else cache.removeQueries({ queryKey: key, exact: true });
  }, [cache, id, user, dirty, palette, file, remove]);
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", guard);
    const intercept = (event: MouseEvent) => {
      if (
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.target ||
        link.origin !== location.origin ||
        link.hasAttribute("download")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!busy) setLeave(link.href);
    };
    document.addEventListener("click", intercept, true);
    return () => {
      window.removeEventListener("beforeunload", guard);
      document.removeEventListener("click", intercept, true);
    };
  }, [dirty, busy]);
  function clear() {
    setError("");
    setNotice("");
  }
  async function submit(reset = false, back = false) {
    clear();
    setBusy(true);
    try {
      const client = themeApi(id);
      const result = reset
        ? await client.reset()
        : await client.save(
            palette,
            file ? await uploadLogo(file) : remove ? null : theme.logo_file_id,
          );
      cache.removeQueries({ queryKey: draftKey, exact: true });
      cache.setQueryData(["course-theme", id], result);
      setPalette(result.palette);
      setFile(undefined);
      setLocal("");
      setRemove(false);
      setNotice(reset ? "Оформление сброшено." : "Оформление сохранено.");
      if (back) router.push(leave);
    } catch (e) {
      setError(
        isAxiosError(e) &&
          e.response?.status === 403 &&
          e.response.data?.detail === "You cannot attach this file"
          ? "Нет прав на использование этого логотипа. Замените или уберите его либо попросите загрузившего его автора сохранить тему."
          : getApiErrorMessage(
              e,
              "Не удалось изменить оформление. Проверьте логотип и повторите попытку.",
            ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link
        className="inline-flex min-h-11 items-center text-primary hover:underline"
        href={href}
      >
        ← К курсу
      </Link>
      {leave && (
        <UnsavedChangesDialog
          canSave={valid}
          onDiscard={() => {
            cache.removeQueries({ queryKey: draftKey, exact: true });
            router.push(leave);
          }}
          onCancel={() => setLeave("")}
          onSave={() => {
            setLeave("");
            void submit(false, true);
          }}
        />
      )}
      <h1 className="text-2xl font-semibold">Оформление курса</h1>
      <fieldset
        disabled={busy}
        className="min-w-0 space-y-5 rounded-2xl bg-white p-4 sm:p-6"
      >
        <ThemePreview
          title={title}
          logo={logo}
          palette={validHex ? palette : theme.palette}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          {keys.map((k) => {
            const issue = problem(k);
            const change = (value: string) => {
              clear();
              setPalette({ ...palette, [k]: value.toUpperCase() });
            };
            return (
              <div key={k} className="min-w-0">
                <div className="mt-2 flex gap-2">
                  <input
                    type="color"
                    aria-label={labels[k] + " — выбрать цвет"}
                    className="size-12 shrink-0 cursor-pointer rounded-lg border border-base-border p-1"
                    value={hex.test(palette[k]) ? palette[k] : theme.palette[k]}
                    onChange={(e) => change(e.target.value)}
                  />
                  <Input
                    label={labels[k]}
                    id={k}
                    spellCheck={false}
                    className="flex-1"
                    value={palette[k]}
                    onChange={(e) => change(e.target.value)}
                    aria-invalid={!!issue}
                    aria-describedby={k + "-error"}
                  />
                </div>
                <p
                  id={k + "-error"}
                  aria-live="polite"
                  className="text-sm text-danger"
                >
                  {issue}
                </p>
              </div>
            );
          })}
        </div>
        <div className="space-y-2">
          <h2 className="font-semibold">Логотип курса</h2>
          <p id="limits" className="text-sm text-dark-gray">
            PNG, JPEG, WebP или GIF до 5 МБ и 4096 × 4096 пикселей. Логотип
            будет общедоступен.
          </p>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-base-raised px-4 font-semibold hover:bg-base-sunken focus-within:outline-2 focus-within:outline-primary">
            {logo ? "Заменить логотип" : "Выбрать логотип"}
            <input
              type="file"
              aria-label="Выбрать логотип"
              aria-describedby="limits"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              onChange={async (e) => {
                const next = e.target.files?.[0];
                e.target.value = "";
                if (!next) return;
                clear();
                if (
                  !/^image\/(png|jpeg|webp|gif)$/.test(next.type) ||
                  !next.size ||
                  next.size > 5 * 1024 * 1024
                ) {
                  setError("Проверьте формат и размер логотипа.");
                  return;
                }
                const url = URL.createObjectURL(next);
                setBusy(true);
                try {
                  const image = new Image();
                  image.src = url;
                  await image.decode();
                  if (Math.max(image.naturalWidth, image.naturalHeight) > 4096)
                    throw new Error();
                  setFile(next);

                  setRemove(false);
                } catch {
                  setError(
                    "Выберите исправное изображение до 4096 × 4096 пикселей.",
                  );
                } finally {
                  URL.revokeObjectURL(url);
                  setBusy(false);
                }
              }}
            />
          </label>
          {file && <p className="break-all">{file.name}</p>}
          {logo && (
            <Button
              variant="secondary"
              onClick={() => {
                clear();
                setFile(undefined);
                setLocal("");
                setRemove(!!theme.logo_file_id);
              }}
            >
              Убрать логотип
            </Button>
          )}
        </div>
        <p className="text-sm text-dark-gray">
          Сохранение и сброс сразу меняют тему для учеников. Черновик не
          изменится. При его публикации может вернуться прежнее оформление.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            className="max-w-full px-3"
            loading={busy}
            disabled={!valid || !dirty}
            onClick={() => submit()}
          >
            Сохранить оформление
          </Button>
          <Button
            variant="secondary"
            className="max-w-full h-auto min-h-11 whitespace-normal px-3"
            disabled={theme.is_default && !dirty}
            onClick={() => {
              if (
                confirm(
                  "Вернуть стандартные цвета и убрать логотип для всех? Несохранённые изменения будут потеряны. Тема черновика не изменится.",
                )
              )
                void submit(true);
            }}
          >
            Вернуть стандартную тему
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <p role="status">{notice}</p>
      </fieldset>
    </>
  );
}
