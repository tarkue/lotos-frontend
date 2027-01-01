"use client";
import { z } from "zod";
import { useFileUrl } from "@/src/shared/ui/private-file";
import { useEffect, useRef, useState } from "react";
import {
  skipToken,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { useNavigationGuard } from "@/src/shared/hooks/navigation-guard";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Typography } from "@/src/shared/ui/typography";
import { RoleType } from "@/src/shared/api/exports";
import { RotateCcw } from "lucide-react";
import { UploadFile } from "@/src/shared/ui/upload-file";
import { ThemeColors } from "./colors";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { UnsavedChangesDialog, useModals } from "@/src/shared/ui/modal";
import { themeApi, logoUrl, type Theme } from "./api";
import { keys, paletteSchema, readablePalette, type Palette } from "./palette";
import { CourseThemeScope } from "./scope";
import { ThemePreview } from "./preview";
import {
  courseHref,
  useSectionVersion,
  requiresCourseDraft,
  useSettingsDraft,
} from "@/src/entity/course-version";
import { ThemeHistory } from "./history";
import styles from "./editor.module.css";

export { ThemePreview };
type Props = { id: number; title: string };
const savedInDraft =
  "Оформление сохранено в черновике. Для показа ученикам нужна публикация.";
const unconfirmedTheme =
  "Не удалось подтвердить изменение оформления. Проверьте текущую тему курса.";
const actionSize = "h-auto min-h-11 max-w-full whitespace-normal px-[12px]";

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
function DefaultTitle({ title }: { title: string }) {
  return (
    <Typography.Title
      className={styles.publishedTitle + " w-full [overflow-wrap:anywhere]"}
    >
      {title}
    </Typography.Title>
  );
}

const savedTheme = z.object({
  schema_version: z.literal(1).optional(),
  is_default: z.literal(false).optional(),
  palette: paletteSchema,
  logo_file_id: z.number().int().positive().nullish(),
});

export function SnapshotColors({ theme }: { theme: unknown }) {
  const saved = savedTheme.safeParse(theme);
  return saved.success ? (
    <CourseThemeScope palette={saved.data.palette} />
  ) : null;
}

export function PublishedColors({ id }: { id: number }) {
  const { data, isError } = useTheme(id);
  return data && !isError && !data.is_default ? (
    <CourseThemeScope palette={data.palette} />
  ) : null;
}

export function ArchivedTheme({
  title,
  theme,
}: {
  title: string;
  theme: unknown;
}) {
  const saved = savedTheme.safeParse(theme);
  const logo = useFileUrl(saved.data?.logo_file_id ?? undefined);
  if (!saved.success) return <DefaultTitle title={title} />;
  return (
    <ThemePreview
      caption="Обзор"
      title={title}
      palette={readablePalette(saved.data.palette, saved.data.palette)}
      logo={logo}
    />
  );
}

export function PublishedTheme({ id, title }: Props) {
  const { data, isError } = useTheme(id);
  if (isError || !data || data.course_id !== id || data.is_default)
    return <DefaultTitle title={title} />;
  return (
    <>
      <CourseThemeScope palette={data.palette} />
      <ThemePreview
        caption="Обзор"
        title={title}
        palette={readablePalette(data.palette, data.palette)}
        logo={logoUrl(data)}
      />
    </>
  );
}

export function ThemeEditor(props: Props) {
  const { user, role, isLoading } = useAuth();
  const selected = useSectionVersion(props.id);
  if (isLoading) return <p role="status">Проверяем доступ…</p>;
  if (!user || (role !== RoleType.TEACHER && role !== RoleType.ADMIN))
    return <p role="alert">Недостаточно прав для изменения оформления.</p>;
  if (selected) {
    const { title, theme } = selected.content;
    if (!selected.draft)
      return (
        <div className="space-y-3 rounded-xl bg-white p-4">
          <p>
            {selected.version === "draft"
              ? "Неполный черновик"
              : "Архивная версия"}{" "}
            · только для чтения
          </p>
          <ArchivedTheme title={title} theme={theme} />
          {!theme && <p>Стандартное оформление</p>}
        </div>
      );
    const saved = savedTheme.safeParse(theme);
    if (theme != null && !saved.success)
      return <p role="alert">Не удалось прочитать оформление черновика.</p>;
    return (
      <div
        className={
          styles.editor +
          " @container space-y-3 hyphens-auto [overflow-wrap:anywhere]"
        }
      >
        <Editor
          id={props.id}
          title={title}
          userId={user.id}
          theme={{
            course_id: props.id,
            schema_version: 1,
            palette: saved.data?.palette ?? {
              primary: "#1D4ED8",
              background: "#FFFFFF",
              accent: "#7E22CE",
            },
            logo_file_id: saved.data?.logo_file_id ?? null,
            logo_url: null,
            updated_at: null,
            is_default: !saved.success,
          }}
        />
      </div>
    );
  }
  return <ThemeWorkspace key={user.id} {...props} userId={user.id} />;
}

type WorkspaceProps = Props & { userId: number };
export function ThemeWorkspace(props: WorkspaceProps) {
  const theme = useTheme(props.id);
  if (theme.isPending) return <p role="status">Загружаем оформление…</p>;
  if (theme.isError || theme.data?.course_id !== props.id)
    return (
      <div className="space-y-3 rounded-2xl bg-white p-4 sm:p-6">
        <p className="text-red" role="alert">
          {getApiErrorMessage(theme.error)}
        </p>
        <Button
          variant="secondary"
          className={actionSize}
          onClick={() => theme.refetch()}
        >
          Повторить
        </Button>
      </div>
    );
  return (
    <div
      className={
        styles.editor +
        " @container space-y-3 hyphens-auto [overflow-wrap:anywhere]"
      }
    >
      <Editor {...props} theme={theme.data} />
      <ThemeHistory id={props.id} userId={props.userId} />
    </div>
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

type ThemeInput = { palette: Palette; file?: File; remove: boolean };
function useThemeInput(id: number, userId: number, theme: Theme) {
  const cache = useQueryClient();
  const selected = useSectionVersion(id);
  const key = [
    "theme-input",
    id,
    userId,
    selected?.draft?.revision ?? "current",
  ];
  const { data: restored } = useQuery<ThemeInput | null>({
    queryKey: key,
    queryFn: skipToken,
    initialData: null,
  });
  // Follow the restored draft until the first local edit. A previous request
  // can finish while this editor is already open again.
  const [edited, setEdited] = useState<ThemeInput | null>();
  const input = edited === undefined ? restored : edited;
  function update(next: ThemeInput | null) {
    const changed =
      next &&
      (next.file ||
        next.remove ||
        keys.some((k) => next.palette[k] !== theme.palette[k]));
    const value = changed ? next : null;
    setEdited(value);
    cache.setQueryData(key, value);
  }
  return { key, input, update, restored: edited === undefined && !!restored };
}

function Editor({
  id,
  title,
  theme,
  userId,
}: WorkspaceProps & { theme: Theme }) {
  const router = useRouter();
  const params = useSearchParams();
  const { addModal, removeModal } = useModals();
  const closeReset = useRef<(() => void) | null>(null);
  useEffect(() => () => closeReset.current?.(), []);
  const picker = useRef<HTMLDivElement>(null);
  const logoAlert = useRef<HTMLParagraphElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const pendingAction = useRef<{
    button: HTMLButtonElement | null;
    source: Element | null;
  } | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const cache = useQueryClient();
  const selected = useSectionVersion(id);
  const version = useSettingsDraft(id, userId);
  const draft = useThemeInput(id, userId, theme);
  const { palette = theme.palette, file, remove = false } = draft.input ?? {};
  const mutationKey = ["course-theme", id, userId];
  const writing = useIsMutating({ mutationKey }) > 0;
  const save = useMutation({
    mutationKey,
    networkMode: "always",
    retry: false,
    mutationFn: (change: { palette: Palette; logo: number | null } | null) =>
      change
        ? themeApi(id).save(change.palette, change.logo)
        : themeApi(id).reset(),
  });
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
  const [logoError, setLogoError] = useState("");
  const [error, setError] = useState("");
  const [resultNotice, setNotice] = useState("");
  const notice =
    resultNotice ||
    (draft.restored && !busy && !error
      ? "Восстановлены несохранённые изменения."
      : "");
  const privateLogo = useFileUrl(
    selected ? (theme.logo_file_id ?? undefined) : undefined,
  );
  const logo = file
    ? local
    : remove
      ? null
      : selected
        ? privateLogo
        : logoUrl(theme);
  const dirty = !!draft.input;
  const { leave, cancel, dismiss } = useNavigationGuard(dirty, busy);
  const validColors = paletteSchema.safeParse(palette).success;
  const preview = readablePalette(palette, theme.palette);
  const valid = validColors && !logoError;
  useEffect(() => {
    if (!logoError || busy) return;
    const active = document.activeElement;
    if (active !== document.body && !picker.current?.contains(active)) return;
    picker.current?.focus({ preventScroll: true });
    logoAlert.current?.scrollIntoView({ block: "nearest" });
  }, [logoError, busy]);
  useEffect(() => {
    const action = pendingAction.current;
    if (busy || !action || !feedback.current) return;
    // The query can notify the editor one render after the local file clears.
    // Wait for the published logo and its controls to occupy their final space.
    if (
      !selected &&
      !error &&
      cache.getQueryData(["course-theme", id]) !== theme
    )
      return;
    pendingAction.current = null;
    const active = document.activeElement;
    if (
      active !== document.body &&
      active !== action.source &&
      active !== action.button
    )
      return;
    // On failure allow a direct retry. On success the button is disabled.
    const target = error && action.button ? action.button : feedback.current;
    target.focus({ preventScroll: true });
    if (target !== feedback.current)
      target.scrollIntoView({ block: "nearest" });
    feedback.current.scrollIntoView({ block: "nearest" });
  }, [busy, error, notice, cache, id, theme, selected]);
  function clear() {
    version.clear();
    setError("");
    setNotice("");
  }
  function cancelLogo(message = "", remove = false) {
    clear();
    draft.update({ palette, remove });
    setLocal("");
    setLogoError(message);
  }
  async function selectLogo([next]: File[]) {
    if (!next) return;
    if (next.type && !/^image\/(png|jpeg|webp|gif)$/i.test(next.type))
      return cancelLogo("Выберите изображение PNG, JPEG, WebP или GIF.");
    clear();
    setLogoError("");
    const url = URL.createObjectURL(next);
    setBusy(true);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (Math.max(image.naturalWidth, image.naturalHeight) > 4096)
        throw new Error();
      draft.update({ palette, file: next, remove: false });
    } catch {
      cancelLogo("Выберите исправное изображение до 4096 × 4096 пикселей.");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }
  function confirmReset() {
    const modalId = addModal({
      title: "Сбросить тему?",
      maxWidth: "480px",
      className:
        styles.reset + " p-[20px] hyphens-auto [overflow-wrap:anywhere]",
      description: selected
        ? "В черновике останутся стандартные цвета без логотипа. Ученики увидят изменения после публикации."
        : "Ученики сразу увидят стандартные цвета без логотипа. Несохранённые изменения будут потеряны. Тема черновика останется прежней.",
      buttons: (
        <div className="flex w-full flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            className={actionSize}
            onClick={() => removeModal(modalId)}
          >
            Отмена
          </Button>
          <Button
            variant="danger"
            className={actionSize}
            onClick={() => {
              removeModal(modalId);
              if (resetButton.current?.isConnected) void submit(true);
            }}
          >
            Сбросить
          </Button>
        </div>
      ),
    });
    closeReset.current = () => removeModal(modalId);
  }
  async function submit(reset = false, back = false, toDraft = false) {
    const submitted = cache.getQueryData(draft.key);
    pendingAction.current = {
      button: reset ? resetButton.current : saveButton.current,
      source: document.activeElement,
    };
    if (!toDraft) clear();
    setBusy(true);
    try {
      const logo =
        !reset && file
          ? await uploadLogo(file)
          : remove
            ? null
            : theme.logo_file_id;
      // Uploading a file and publishing it are separate operations. Never
      // publish from a view the user left while the file was uploading.
      if (!saveButton.current?.isConnected) return;
      if (selected || toDraft) {
        const failure = await version.save((content) => {
          if (reset) return { theme: null };
          const existing = content.theme;
          const colors = { ...preview };
          for (const key of keys) {
            const previous = existing?.palette?.[key];
            if (palette[key] === theme.palette[key] && previous)
              colors[key] = previous;
          }
          return {
            theme: {
              ...existing,
              schema_version: 1,
              palette: {
                ...existing?.palette,
                ...readablePalette(colors, theme.palette),
              },
              logo_file_id:
                file || remove ? logo : (existing?.logo_file_id ?? null),
            },
          };
        });
        if (failure) {
          setError(failure);
          return;
        }
        if (cache.getQueryData(draft.key) === submitted) draft.update(null);
        if (!saveButton.current?.isConnected) return;
        setError("");
        setNotice(savedInDraft);
        if (back && leave) router.push(leave.href);
        return;
      }
      const result = await save.mutateAsync(
        reset ? null : { palette: preview, logo },
      );
      if (
        result.course_id !== id ||
        (reset
          ? !result.is_default || result.logo_file_id !== null
          : result.is_default ||
            result.logo_file_id !== logo ||
            keys.some(
              (key) =>
                result.palette[key].toUpperCase() !==
                preview[key].toUpperCase(),
            ))
      ) {
        setError(unconfirmedTheme);
        return;
      }
      // A return through browser history can already have produced a newer draft.
      if (cache.getQueryData(draft.key) === submitted) draft.update(null);
      if (!saveButton.current?.isConnected) {
        void cache.invalidateQueries({ queryKey: ["course-theme", id] });
        return;
      }
      cache.setQueryData(["course-theme", id], result);
      setLogoError("");
      setLocal("");
      setNotice(reset ? "Оформление сброшено." : "Оформление сохранено.");
      if (back && leave) {
        pendingAction.current = null;
        router.push(leave.href);
      }
    } catch (e) {
      if (e instanceof z.ZodError) {
        setError(unconfirmedTheme);
        return;
      }
      if (requiresCourseDraft(e)) {
        setError(
          reset
            ? "Сброс опубликованной темы недоступен. Измените оформление через черновик."
            : await version.prepare(),
        );
        return;
      }
      setError(
        isAxiosError(e) &&
          e.response?.status === 403 &&
          e.response.data?.detail === "You cannot attach this file"
          ? "Нет прав на использование этого логотипа. Замените или уберите его либо попросите загрузившего его автора сохранить тему."
          : isAxiosError(e) && e.response?.status === 409
            ? "Конфликт при сохранении оформления. Проверьте версию курса. Изменения остались в форме."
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
      {(dirty || !theme.is_default) && <CourseThemeScope palette={preview} />}
      {leave && (
        <UnsavedChangesDialog
          canSave={valid && !writing}
          onDiscard={() => {
            draft.update(null);
            router.push(leave.href);
          }}
          onCancel={cancel}
          onSave={() => {
            dismiss();
            void submit(false, true);
          }}
        />
      )}
      <fieldset
        disabled={busy}
        className="min-w-0 space-y-3 rounded-xl bg-white p-[16px] sm:px-6 @max-[8rem]:px-[8px]"
      >
        <ThemePreview title={title} logo={logo} palette={preview} />
        <ThemeColors
          palette={palette}
          preview={preview}
          onChange={(next) => {
            clear();
            draft.update({ palette: next, file, remove });
          }}
        />
        <section aria-labelledby="logo-title" className="space-y-2">
          <Typography.Subtitle id="logo-title" component="h2">
            Логотип курса
          </Typography.Subtitle>
          <p className="text-[length:1rem] text-dark-gray">
            {selected
              ? "Ученики увидят логотип после публикации."
              : "Опубликованный логотип виден всем."}
          </p>
          <UploadFile
            ref={picker}
            className="gap-0 py-1 [&>span]:py-1 [&>span]:text-[length:1rem]"
            aria-label="Выбрать логотип"
            multiple={false}
            disabled={busy}
            accept=".png,.jpg,.jpeg,.webp,.gif"
            maxSize={5 * 1024 * 1024}
            formatHint="PNG, JPEG, WebP или GIF до 5 МиБ и 4096 × 4096 пикселей"
            onFilesSelected={selectLogo}
            onFilesRejected={cancelLogo}
          />
          {logoError && (
            <p
              ref={logoAlert}
              role="alert"
              className="scroll-mb-4 text-[length:1rem] text-red"
            >
              {logoError}
            </p>
          )}
          {file && (
            <p className="text-[length:1rem] [overflow-wrap:anywhere]">
              {file.name}
            </p>
          )}
          {(file || logo || remove || logoError) && (
            <Button
              variant="muted"
              className={actionSize}
              onClick={() => {
                cancelLogo("", !logoError && !remove && !!theme.logo_file_id);
                picker.current?.focus();
              }}
            >
              {logoError
                ? "Отменить выбор"
                : remove
                  ? "Вернуть логотип"
                  : "Убрать логотип"}
            </Button>
          )}
        </section>
        <div className="space-y-3">
          <p className="text-[length:1rem] text-dark-gray">
            Если курс использует версии, ученики увидят изменения после
            публикации черновика.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              ref={saveButton}
              className={actionSize + " scroll-mt-24"}
              loading={busy}
              disabled={writing || !valid || !dirty || version.ready}
              onClick={() => submit()}
            >
              {selected ? "Сохранить в черновик" : "Сохранить оформление"}
            </Button>
            <Button
              ref={resetButton}
              variant="secondary"
              className={actionSize + " gap-[8px] scroll-mt-24 sm:px-5"}
              disabled={writing || (theme.is_default && !dirty)}
              onClick={confirmReset}
            >
              <RotateCcw className="shrink-0" size={18} aria-hidden />
              Сбросить тему
            </Button>
          </div>
          {version.ready && (
            <Button
              className={actionSize}
              disabled={writing || !valid || busy}
              onClick={() => submit(false, false, true)}
            >
              Сохранить в черновик
            </Button>
          )}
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
              {notice === savedInDraft && (
                <Link
                  className="block w-fit font-semibold text-primary-hover underline"
                  href={courseHref("/catalog/courses/" + id, params, "draft")}
                >
                  Посмотреть черновик
                </Link>
              )}
            </p>
          )}
        </div>
      </fieldset>
    </>
  );
}
