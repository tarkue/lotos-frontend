"use client";
import { useNavigationGuard } from "@/src/shared/hooks/navigation-guard";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/src/shared/api/context/auth-context";

import { CourseProps } from "@/src/entity/course";
import { isAxiosError } from "axios";
import {
  courseHref,
  useSectionVersion,
  requiresCourseDraft,
  useSettingsDraft,
} from "@/src/entity/course-version";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { createFieldProps } from "@/src/shared/libs/form-utils";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { toast } from "@/src/shared/ui/toast";
import { Typography } from "@/src/shared/ui/typography";
import {
  CoverUpload,
  CoverPreview,
} from "@/src/entity/files/ui/teacher-upload";
import {
  createFormHook,
  createFormHookContexts,
  useStore,
} from "@tanstack/react-form";
import z from "zod";

const { fieldContext, formContext } = createFormHookContexts();

const { useAppForm } = createFormHook({
  fieldComponents: {
    Input,
  },
  formComponents: {
    Button,
  },
  fieldContext,
  formContext,
});

type Props = CourseProps & { action?: React.FC<CourseProps> };

export function CourseSettingsForm(props: Props) {
  const { user } = useAuth();
  const selected = useSectionVersion(props.course.id);
  if (!user) return null;
  if (selected && !selected.draft)
    return (
      <>
        <p className="text-dark-gray">
          {selected.version === "draft"
            ? "Неполный черновик"
            : "Архивная версия"}{" "}
          · только для чтения
        </p>
        {selected.content.img_url && (
          <CoverPreview url={selected.content.img_url} />
        )}
        <Typography.Title className="wrap-anywhere">
          {selected.content.title}
        </Typography.Title>
        <p className="whitespace-pre-wrap wrap-anywhere">
          {selected.content.description}
        </p>
        <p className="mt-3">Участники и заявки общие для всех версий.</p>
      </>
    );
  const content = selected?.content;
  return (
    <SettingsEditor
      key={[user.id, props.course.id, selected?.version].join(":")}
      course={
        content
          ? {
              id: props.course.id,
              title: content.title,
              description: content.description,
              img_url: content.img_url,
            }
          : props.course
      }
      action={selected ? undefined : props.action}
      userId={user.id}
    />
  );
}

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Укажите название курса")
    .max(255, "Не более 255 символов"),
  description: z.string(),
  img_url: z.string().max(500, "Ссылка на обложку слишком длинная"),
});

const courseSettings = z.object({
  id: z.number().int().positive(),
  title: z.string().regex(/\S/),
  description: z.string().nullable(),
  img_url: z.string().nullable(),
});

function SettingsEditor({
  course,
  action,
  userId,
}: Props & { userId: number }) {
  const Act = action;
  const router = useRouter();
  const params = useSearchParams();
  const [saved, setSaved] = useState({
    title: course.title,
    description: course.description ?? "",
    img_url: course.img_url || "",
  });
  const cache = useQueryClient();
  const version = useSettingsDraft(course.id, userId);
  const selected = useSectionVersion(course.id);
  const [warning, setWarning] = useState("");
  const key = [
    "course-settings-input",
    userId,
    course.id,
    selected?.draft?.revision ?? "current",
  ];
  // Browser history can unmount the form without a click. Keep the draft
  // in this login's query cache, never in the URL or persistent storage.
  const { data: draft } = useQuery<typeof saved | null>({
    queryKey: key,
    queryFn: skipToken,
    initialData: null,
    gcTime: Infinity,
  });
  const [initialCover] = useState(draft?.img_url ?? saved.img_url);
  const element = useRef<HTMLFormElement>(null);
  const changed = (values: typeof saved) =>
    values.title !== saved.title ||
    values.description !== saved.description ||
    values.img_url !== saved.img_url;
  const form = useAppForm({
    defaultValues: draft ?? saved,
    onSubmitMeta: { destination: "", toDraft: false },
    validators: { onMount: schema, onChange: schema },
    listeners: {
      onChange: ({ formApi }) => {
        version.clear();
        setWarning("");
        const { values } = formApi.state;
        cache.setQueryData(key, changed(values) ? values : null);
      },
    },
    onSubmit: async ({ value, meta, formApi }) => {
      let verifying = false;
      try {
        const next = schema.parse(value);
        const submitted = cache.getQueryData(key);
        const changes = {
          ...(value.title !== saved.title && { title: next.title }),
          ...(next.description !== saved.description && {
            description: next.description,
          }),
          ...(next.img_url !== saved.img_url && { img_url: next.img_url }),
        };
        if (selected || meta.toDraft) {
          const failure = await version.save(() => changes);
          if (failure) {
            setWarning(failure);
            return;
          }
        } else {
          const updated = await api.teacher.updateCourse(course.id, changes);
          // A partial 2xx does not establish what was persisted. Read once,
          // without replaying the mutation or clearing the local input first.
          verifying = true;
          const current = courseSettings.safeParse(
            await api.teacher.getCourse(course.id),
          );
          if (
            (updated?.id != null && updated.id !== course.id) ||
            !current.success ||
            current.data.id !== course.id ||
            (changes.title !== undefined &&
              current.data.title !== changes.title) ||
            (changes.description !== undefined &&
              current.data.description !== changes.description) ||
            (changes.img_url !== undefined &&
              current.data.img_url !== changes.img_url)
          ) {
            setWarning(
              "Не удалось подтвердить сохранение настроек. Введённые данные остались в форме.",
            );
            return;
          }
          verifying = false;
          next.title = current.data.title;
          next.description = current.data.description ?? "";
          next.img_url = current.data.img_url ?? "";
        }
        // A new visit can already have its own edits while the PUT is pending.
        if (cache.getQueryData(key) === submitted)
          cache.setQueryData(key, null);
        if (!element.current?.isConnected) return;
        if (selected) {
          setSaved(next);
          formApi.reset(next);
          setWarning("");
          toast({ title: "Черновик сохранён", variant: "success" });
          if (meta.destination) router.push(meta.destination);
          return;
        }
        if (meta.toDraft) {
          formApi.reset(saved);
          setWarning("");
          toast({ title: "Черновик сохранён", variant: "success" });
          router.push(
            courseHref("/catalog/courses/" + course.id, params, "draft"),
          );
          return;
        }
        setWarning("");
        version.clear();
        setSaved(next);
        formApi.reset(next);
        if (meta.destination) router.push(meta.destination);
        else router.refresh();
        toast({
          title: "Изменения применены",
          variant: "success",
        });
      } catch (error) {
        if (verifying) {
          setWarning(
            "Не удалось подтвердить сохранение настроек. " +
              getApiErrorMessage(error),
          );
          return;
        }
        if (requiresCourseDraft(error)) {
          setWarning(await version.prepare());
          return;
        }
        toast({
          title:
            isAxiosError(error) && error.response?.status === 400
              ? "Некорректные данные"
              : getApiErrorMessage(
                  error,
                  "Не удалось сохранить настройки курса.",
                ),
          variant: "warning",
        });
      }
    },
  });

  const [isUploading, setIsUploading] = useState(false);

  const dirty = useStore(form.store, ({ values }) => changed(values));
  const busy =
    useStore(form.store, (state) => state.isSubmitting) || isUploading;
  const canSave = useStore(form.store, (state) => state.canSubmit);
  const { leave, cancel, dismiss } = useNavigationGuard(dirty || busy, busy);

  return (
    <>
      {leave && (
        <UnsavedChangesDialog
          canSave={canSave && !busy}
          onCancel={cancel}
          onDiscard={() => {
            cache.setQueryData(key, null);
            dismiss();
            router.push(leave.href);
          }}
          onSave={() => {
            dismiss();
            void form.handleSubmit({ destination: leave.href, toDraft: false });
          }}
        />
      )}
      <form
        ref={element}
        className="@container flex flex-col gap-3 w-full"
        onSubmit={async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!busy) await form.handleSubmit();
        }}
      >
        {selected && (
          <p className="text-dark-gray">
            Изменения сохраняются в черновике. Участники и заявки общие для всех
            версий.
          </p>
        )}
        <fieldset
          disabled={form.state.isSubmitting}
          className="flex min-w-0 flex-col gap-3 w-full"
        >
          <div className="flex flex-col gap-2 w-full [&_.text-sm]:text-[length:1rem] [overflow-wrap:anywhere] [&_[role=button]]:gap-0 [&_[role=button]]:py-1 [&_[role=button]>span]:py-1">
            <Typography.Body bold className="text-dark-gray select-none">
              Изображение курса
            </Typography.Body>
            <form.Field name="img_url">
              {(field) => (
                <CoverUpload
                  initial={initialCover}
                  onBusy={setIsUploading}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
          </div>
          <form.AppField
            {...createFieldProps(
              "title",
              "Название курса",
              "text",
              "Название курса",
            )}
          />
          <form.AppField
            {...createFieldProps(
              "description",
              "Описание курса...",
              "text",
              "Описание курса",
              "textarea",
            )}
          />
        </fieldset>
        {warning && (
          <p role="alert" className="text-dark-gray">
            {warning}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {version.ready && (
            <Button
              type="button"
              className="h-auto whitespace-normal py-2"
              disabled={busy || !canSave}
              onClick={() =>
                form.handleSubmit({ destination: "", toDraft: true })
              }
            >
              Сохранить в черновик
            </Button>
          )}
          <form.AppForm>
            <form.Button
              disabled={busy || !dirty || !canSave || version.ready}
              type="submit"
              className="w-fit max-w-full h-auto min-h-11 whitespace-normal @max-[8rem]:w-full @max-[8rem]:px-[12px]"
            >
              {selected ? "Сохранить в черновик" : "Изменить"}
            </form.Button>
          </form.AppForm>
          {Act && <Act course={course} />}
        </div>
      </form>
    </>
  );
}
