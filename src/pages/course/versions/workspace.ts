import {
  invalidateVersionHistory,
  draftSchema,
} from "@/src/entity/course-version";
import { themeKey } from "@/src/features/course-theme";
import { useState } from "react";
import {
  replaceEqualDeep,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useLocalInput, useUnloadWarning } from "./local";
import {
  publicationIssue,
  type Content,
  type Draft,
  type Version,
} from "./model";

const options = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  gcTime: 0,
};
function denied(error: unknown) {
  return (
    isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)
  );
}

export function useWorkspace(
  user: number,
  course: number,
  mode: "draft" | "new" | "archive",
) {
  const creating = mode === "new";
  const archive = mode === "archive";
  const root = "/courses/" + course;
  const cache = useQueryClient();
  const draftKey = ["course-draft", user, course];
  const [edit, setEdit] = useLocalInput<Draft>(user, course);
  // Navigation can remount the editor while the previous request is still in flight.
  const mutationKey = ["version-action", user, course];
  const busy = useIsMutating({ mutationKey }) > 0;
  const operation = useMutation({
    mutationKey,
    mutationFn: (perform: () => Promise<void>) => perform(),
    retry: false,
    gcTime: 0,
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [publishedRevision, setPublishedRevision] = useState<number>();
  const [stale, setStale] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [changed, setChanged] = useState(false);
  const [latest, setLatest] = useState<Draft>();
  const [copy, setCopy] = useState<Content>();
  const [requested, setConfirm] = useState<Version | "publish" | undefined>(
    creating && !edit ? "publish" : undefined,
  );
  const [needsSave, setNeedsSave] = useState(creating && !!edit);
  const [wasCreating, setWasCreating] = useState(creating);
  if (creating !== wasCreating) {
    setWasCreating(creating);
    if (creating) setNeedsSave(!!edit);
    if (!creating) setConfirm(undefined);
    else if (!edit) {
      setConfirm("publish");
      setError("");
    }
  }
  const [pendingComment, setPendingComment] = useState<string>();

  const requestDraft = async (options: Parameters<typeof api.request>[0]) =>
    draftSchema(course).parse(await api.request(options));
  const read = () => requestDraft({ url: root + "/draft" });
  const initial = useQuery({
    ...options,
    queryKey: draftKey,
    queryFn: read,
    enabled: !archive,
  });
  const draft = initial.data;
  const content = edit?.content ?? draft?.content;
  const conflict =
    changed || !!(edit && draft && edit.revision !== draft.revision);
  const locked = !!edit || conflict;
  const revision = { expected_revision: draft?.revision };
  useUnloadWarning(!!edit);

  function accept(next: Draft) {
    // A completed write must reach the same course even after navigating away and back.
    if (cache.getQueryState(draftKey)) {
      void cache.cancelQueries({ queryKey: draftKey, exact: true });
      cache.setQueryData<Draft>(draftKey, (current) =>
        current && current.revision > next.revision ? current : next,
      );
    }
    setNeedsSave(false);
    setEdit();
    setLatest(undefined);
    setChanged(false);
    setStale(false);
  }
  function run(job: () => Promise<void>) {
    if (cache.isMutating({ mutationKey })) return;
    const trigger = document.activeElement;
    operation.mutate(async () => {
      setError("");
      setNotice("");
      try {
        await job();
      } catch (cause) {
        if (draft && isAxiosError(cause) && cause.response?.status === 409) {
          if (archive)
            setError(
              "Черновик изменился. Проверьте новую ревизию перед восстановлением.",
            );
          else setChanged(true);
          setLatest(undefined);
          setConfirm(undefined);
        } else {
          if (denied(cause) && isAxiosError(cause)) {
            // Writes can also be forbidden by a feature or attachment policy.
            if (
              cause.config?.method === "get" ||
              cause.response?.status === 401
            )
              setRevoked(true);
            else {
              await cache.cancelQueries({ queryKey: draftKey, exact: true });
              await cache.refetchQueries({
                queryKey: draftKey,
                exact: true,
                type: "active",
              });
            }
          }
          setError(
            getApiErrorMessage(
              cause,
              "Не удалось выполнить действие. Попробуйте снова.",
            ),
          );
        }
      } finally {
        requestAnimationFrame(() => {
          if (
            document.activeElement === document.body &&
            trigger instanceof HTMLButtonElement &&
            trigger.isConnected
          )
            trigger.focus({ preventScroll: true });
        });
      }
    });
  }

  function change(next: Content) {
    if (!draft) return;
    setNeedsSave(false);
    const original = replaceEqualDeep(draft.content, next) === draft.content;
    setEdit(
      original
        ? undefined
        : {
            ...draft,
            revision: edit?.revision ?? draft.revision,
            content: next,
          },
    );
    setNotice("");
    setError("");
  }

  function write(
    values:
      | { content: Content }
      | {
          module_position: number;
          material_position: number;
          num_questions: number;
        },
  ) {
    const save = "content" in values;
    return run(async () => {
      accept(
        await requestDraft({
          url: root + (save ? "/draft" : "/draft/generate-test"),
          method: save ? "PUT" : "POST",
          data: { ...revision, ...values },
          timeout: save ? 30000 : 180000,
        }),
      );
      setNotice(save ? "Черновик сохранён." : "Тест добавлен в черновик.");
    });
  }

  const confirm =
    draft && !locked && (requested !== "publish" || !publicationIssue(content))
      ? requested
      : undefined;
  function release(message: string) {
    if (!confirm || !draft || locked) return;
    return run(async () => {
      const path = confirm === "publish" ? "publish" : confirm.id + "/restore";
      setPendingComment(message);
      const version = await api.request<Version>({
        url: root + "/versions/" + path,
        method: "POST",
        data: { ...revision, message },
      });
      if (!Number.isSafeInteger(version?.number) || version.number < 1)
        throw new Error();
      setConfirm(undefined);
      setPendingComment(undefined);
      cache.removeQueries({ queryKey: themeKey(course, user), exact: true });
      setNotice("Опубликована версия " + version.number + ".");
      void invalidateVersionHistory(cache, user, course);
      if (archive) {
        void cache.invalidateQueries({ queryKey: draftKey, exact: true });
        return;
      }
      setPublishedRevision(draft.revision + 1);
      try {
        accept(await read());
      } catch (cause) {
        if (denied(cause)) setRevoked(true);
        else setStale(true);
      }
    });
  }

  return {
    initial,
    publishedRevision,
    needsSave,
    draft,
    content,
    edit,
    locked,
    busy,
    error,
    notice,
    stale,
    conflict,
    latest,
    copy,
    forbidden: revoked || denied(initial.error),
    dialog:
      confirm && draft
        ? {
            confirm,
            revision: draft.revision,
            busy,
            error,
            release,
            initialMessage: pendingComment,
            cancel: () => {
              setConfirm(undefined);
              setPendingComment(undefined);
              setError("");
            },
          }
        : undefined,
    requestPublication: () => {
      setError("");
      setConfirm("publish");
    },
    requestRestore: (version: Version) =>
      run(async () => {
        await initial.refetch({ throwOnError: true });
        setConfirm(version);
      }),
    open: () =>
      run(async () => {
        accept(await requestDraft({ url: root + "/draft", method: "POST" }));
        void invalidateVersionHistory(cache, user, course);
      }),
    refresh: () => run(async () => accept(await read())),
    compareServer: () => run(async () => setLatest(await read())),
    replace: () => {
      if (!latest) return;
      if (edit) setCopy(edit.content);
      accept(latest);
      setNotice("Загружена ревизия " + latest.revision + ".");
      void invalidateVersionHistory(cache, user, course);
    },
    change,
    write,
  };
}
