"use client";
import { useState } from "react";

import { CourseProps } from "@/src/entity/course";
import { api } from "@/src/shared/api";
import { createFieldProps } from "@/src/shared/libs/form-utils";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { toast } from "@/src/shared/ui/toast";
import { Typography } from "@/src/shared/ui/typography";
import { CoverUpload } from "@/src/entity/files/ui/teacher-upload";
import { createFormHook, createFormHookContexts } from "@tanstack/react-form";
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
  const form = useAppForm({
    defaultValues: {
      title: course.title,
      description: course.description,
      img_url: course.img_url || "",
    },
    validators: {
      onChange: z.object({
        title: z.string().trim().min(1, "Укажите название курса"),
        description: z.string().nullable().nonoptional(),
        img_url: z.string(),
      }),
    },
    onSubmit: async ({ value }) => {
      try {
        await api.teacher.updateCourse(course.id, {
          ...value,
          title: value.title.trim(),
        });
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

  return (
    <form
      className="@container flex flex-col gap-3 w-full"
      onSubmit={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isUploading) await form.handleSubmit();
      }}
    >
      <div className="flex flex-col gap-3 w-full">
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
      </div>
      <div className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.Button
            disabled={isUploading}
            type="submit"
            className="w-fit @max-[8rem]:w-full @max-[8rem]:px-[12px]"
          >
            Изменить
          </form.Button>
        </form.AppForm>
        {Act && <Act course={course} />}
      </div>
    </form>
  );
};
