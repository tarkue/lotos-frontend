"use client";
import { useNavigationGuard } from "@/src/shared/hooks/navigation-guard";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/src/shared/api/context/auth-context";

import { CourseProps } from "@/src/entity/course";
import { api } from "@/src/shared/api";
import { createFieldProps } from "@/src/shared/libs/form-utils";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { toast } from "@/src/shared/ui/toast";
import { Typography } from "@/src/shared/ui/typography";
import { CoverUpload } from "@/src/entity/files/ui/teacher-upload";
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
  if (!user) return null;
  return (
    <SettingsEditor
      key={user.id + ":" + props.course.id}
      {...props}
      userId={user.id}
    />
  );
}

const schema = z.object({
  title: z.string().trim().min(1, "Укажите название курса"),
  description: z.string().nullable().nonoptional(),
  img_url: z.string(),
});

function SettingsEditor({
  course,
  action,
  userId,
}: Props & { userId: number }) {
  const Act = action;
  const router = useRouter();
  const [saved, setSaved] = useState({
    title: course.title,
    description: course.description,
    img_url: course.img_url || "",
  });
  const cache = useQueryClient();
  const key = ["course-settings-input", userId, course.id];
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
    onSubmitMeta: { destination: "" },
    validators: { onMount: schema, onChange: schema },
    listeners: {
      onChange: ({ formApi }) => {
        const { values } = formApi.state;
        cache.setQueryData(key, changed(values) ? values : null);
      },
    },
    onSubmit: async ({ value, meta, formApi }) => {
      try {
        const next = { ...value, title: value.title.trim() };
        const submitted = cache.getQueryData(key);
        await api.teacher.updateCourse(course.id, next);
        // A new visit can already have its own edits while the PUT is pending.
        if (cache.getQueryData(key) === submitted)
          cache.setQueryData(key, null);
        if (!element.current?.isConnected) return;
        setSaved(next);
        formApi.reset(next);
        if (meta.destination) router.push(meta.destination);
        toast({
          title: "Изменения применены",
          variant: "success",
        });
      } catch {
        toast({
          title: "Некорректные данные",
          description: "Попробуйте ввести данные заново.",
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
            void form.handleSubmit({ destination: leave.href });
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
        <div className="flex flex-wrap gap-2">
          <form.AppForm>
            <form.Button
              disabled={busy}
              type="submit"
              className="w-fit @max-[8rem]:w-full @max-[8rem]:px-[12px]"
            >
              Изменить
            </form.Button>
          </form.AppForm>
          {Act && <Act course={course} />}
        </div>
      </form>
    </>
  );
}
