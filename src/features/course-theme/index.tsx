"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { useRouter } from "next/navigation";
import { Typography } from "@/src/shared/ui/typography";
import { RoleType } from "@/src/shared/api/exports";
import { RotateCcw } from "lucide-react";
import { UploadFile } from "@/src/shared/ui/upload-file";
import { ThemeColors } from "./colors";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { UnsavedChangesDialog, useModals } from "@/src/shared/ui/modal";
import { themeApi, logoUrl, type Theme } from "./api";
import { keys, colorError, type Palette } from "./palette";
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
      <Typography.Title className="w-full [overflow-wrap:anywhere]">
        {title}
      </Typography.Title>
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
  const { user, role, isLoading } = useAuth();
  if (isLoading) return <p role="status">Проверяем доступ…</p>;
  if (!user || (role !== RoleType.TEACHER && role !== RoleType.ADMIN))
    return <p role="alert">Недостаточно прав для изменения оформления.</p>;
  return <ThemeWorkspace key={user.id} {...props} userId={user.id} />;
}

type WorkspaceProps = Props & { userId: number };
export function ThemeWorkspace(props: WorkspaceProps) {
  const theme = useTheme(props.id);
  if (theme.isPending) return <p role="status">Загружаем оформление…</p>;
  if (theme.isError || !theme.data)
    return (
      <div className="space-y-3 rounded-2xl bg-white p-4 sm:p-6">
        <p className="text-red" role="alert">
          {getApiErrorMessage(theme.error)}
        </p>
        <Button variant="secondary" onClick={() => theme.refetch()}>
          Повторить
        </Button>
      </div>
    );
  return (
    <>
      <Editor {...props} theme={theme.data} />
      <ThemeHistory id={props.id} userId={props.userId} />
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

function Editor({
  id,
  title,
  theme,
  userId,
}: WorkspaceProps & { theme: Theme }) {
  const router = useRouter();
  const { addModal, removeModal } = useModals();
  const picker = useRef<HTMLDivElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const pendingAction = useRef<HTMLButtonElement | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const cache = useQueryClient();
  const draftKey = ["theme-input", id, userId];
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
  const [leave, setLeave] = useState<HTMLAnchorElement | null>(null);
  const logo = local || (remove ? null : logoUrl(theme));
  const dirty =
    !!file || remove || keys.some((k) => palette[k] !== theme.palette[k]);
  const valid = !keys.some((key) => colorError(palette, key));
  useEffect(() => {
    const action = pendingAction.current;
    if (busy || !action || !feedback.current) return;
    pendingAction.current = null;
    // On failure allow a direct retry. On success the button is disabled.
    const target = error ? action : feedback.current;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "nearest" });
    feedback.current.scrollIntoView({ block: "nearest" });
  }, [busy, error, notice]);
  useEffect(() => {
    const key = ["theme-input", id, userId];
    if (dirty) cache.setQueryData(key, { palette, file, remove });
    else cache.removeQueries({ queryKey: key, exact: true });
  }, [cache, id, userId, dirty, palette, file, remove]);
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
      if (!busy) setLeave(link);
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
  async function selectLogo([next]: File[]) {
    if (!next) return;
    clear();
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
      setError("Выберите исправное изображение до 4096 × 4096 пикселей.");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }
  function confirmReset() {
    const modalId = addModal({
      title: "Сбросить тему?",
      maxWidth: "480px",
      description:
        "Ученики сразу увидят стандартные цвета без логотипа. Несохранённые изменения будут потеряны. Тема черновика останется прежней.",
      buttons: (
        <div className="flex w-full flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            className="px-3"
            onClick={() => removeModal(modalId)}
          >
            Отмена
          </Button>
          <Button
            variant="danger"
            className="px-3"
            onClick={() => {
              removeModal(modalId);
              void submit(true);
            }}
          >
            Сбросить
          </Button>
        </div>
      ),
    });
  }
  async function submit(reset = false, back = false) {
    pendingAction.current = reset ? resetButton.current : saveButton.current;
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
      if (back && leave) {
        pendingAction.current = null;
        router.push(leave.href);
      }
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
      {leave && (
        <UnsavedChangesDialog
          canSave={valid}
          onDiscard={() => {
            cache.removeQueries({ queryKey: draftKey, exact: true });
            router.push(leave.href);
          }}
          onCancel={() => {
            // Opening the dialog collapses the mobile navigation.
            (
              leave.closest("details")?.querySelector("summary") ?? leave
            ).focus();
            setLeave(null);
          }}
          onSave={() => {
            setLeave(null);
            void submit(false, true);
          }}
        />
      )}
      <fieldset
        disabled={busy}
        className="min-w-0 space-y-5 rounded-2xl bg-white p-4 sm:p-6"
      >
        <ThemePreview
          title={title}
          logo={logo}
          palette={valid ? palette : theme.palette}
        />
        {!valid && (
          <p className="text-sm text-dark-gray">
            Пока в палитре есть ошибки, в примере показаны сохранённые цвета.
          </p>
        )}
        <ThemeColors
          palette={palette}
          fallback={theme.palette}
          onChange={(next) => {
            clear();
            setPalette(next);
          }}
        />
        <section aria-labelledby="logo-title" className="space-y-2">
          <Typography.Subtitle id="logo-title" component="h2">
            Логотип курса
          </Typography.Subtitle>
          <p className="text-sm text-dark-gray">
            После сохранения логотип будет виден всем.
          </p>
          <UploadFile
            ref={picker}
            aria-label="Выбрать логотип"
            multiple={false}
            disabled={busy}
            accept="image/png,image/jpeg,image/webp,image/gif"
            maxSize={5 * 1024 * 1024}
            formatHint="PNG, JPEG, WebP или GIF до 5 МиБ и 4096 × 4096 пикселей"
            onFilesSelected={selectLogo}
          />
          {file && (
            <p className="text-sm [overflow-wrap:anywhere]">{file.name}</p>
          )}
          {(file || logo || remove) && (
            <Button
              variant="muted"
              className="max-w-full h-auto min-h-11 whitespace-normal px-3"
              onClick={() => {
                clear();
                setFile(undefined);
                setLocal("");
                setRemove(!remove && !!theme.logo_file_id);
                picker.current?.focus();
              }}
            >
              {remove ? "Вернуть логотип" : "Убрать логотип"}
            </Button>
          )}
        </section>
        <div className="space-y-3">
          <p className="text-sm text-dark-gray">
            Ученики увидят изменения сразу. При публикации черновика его тема
            заменит текущую.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              ref={saveButton}
              className="max-w-full h-auto min-h-11 whitespace-normal px-3 scroll-mt-24"
              loading={busy}
              disabled={!valid || !dirty}
              onClick={() => submit()}
            >
              Сохранить оформление
            </Button>
            <Button
              ref={resetButton}
              variant="secondary"
              className="scroll-mt-24"
              disabled={theme.is_default && !dirty}
              onClick={confirmReset}
            >
              <RotateCcw size={18} aria-hidden />
              Сбросить тему
            </Button>
          </div>
          {error && (
            <p
              ref={feedback}
              role="alert"
              className="scroll-mb-4 text-red [overflow-wrap:anywhere]"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              ref={feedback}
              tabIndex={-1}
              role="status"
              className="scroll-mt-24 scroll-mb-4 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover"
            >
              {notice}
            </p>
          )}
        </div>
      </fieldset>
    </>
  );
}
