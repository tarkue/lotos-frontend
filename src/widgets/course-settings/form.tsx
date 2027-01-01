"use client";
import { useNavigationGuard } from "@/src/shared/hooks/navigation-guard";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { useRouter } from "next/navigation";
import { useState } from "react";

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

export const CourseSettingsForm = ({
  course,
  action,
}: CourseProps & { action?: React.FC<CourseProps> }) => {
  const Act = action;
  const router = useRouter();
  const [saved, setSaved] = useState({
    title: course.title,
    description: course.description,
    img_url: course.img_url || "",
  });
  const form = useAppForm({
    defaultValues: saved,
    onSubmitMeta: { destination: "" },
    validators: {
      onChange: z.object({
        title: z.string().trim().min(1, "Укажите название курса"),
        description: z.string().nullable().nonoptional(),
        img_url: z.string(),
      }),
    },
    onSubmit: async ({ value, meta, formApi }) => {
      try {
        const next = { ...value, title: value.title.trim() };
        await api.teacher.updateCourse(course.id, next);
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

  const dirty = useStore(
    form.store,
    ({ values }) =>
      values.title !== saved.title ||
      values.description !== saved.description ||
      values.img_url !== saved.img_url,
  );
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
            <CoverUpload
              initial={course.img_url}
              onBusy={setIsUploading}
              onChange={(url) => form.setFieldValue("img_url", url)}
            />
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
};
