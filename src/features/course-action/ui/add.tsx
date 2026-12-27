"use client";
import { type MouseEvent, useState } from "react";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { createFieldProps } from "@/src/shared/libs/form-utils";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { Typography } from "@/src/shared/ui/typography";
import { CoverUpload } from "@/src/entity/files/ui/teacher-upload";
import {
  createFormHook,
  createFormHookContexts,
  useStore,
} from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import z from "zod";

const { fieldContext, formContext } = createFormHookContexts();

const { useAppForm } = createFormHook({
  fieldComponents: {
    Input,
  },
  formComponents: {},
  fieldContext,
  formContext,
});

const CourseCreateForm = () => {
  const router = useRouter();
  const { clear } = useModals();
  const form = useAppForm({
    defaultValues: {
      title: "",
      description: "",
      img_url: "",
    },
    validators: {
      onSubmit: z.object({
        img_url: z.string(),
        title: z.string().trim().min(1, "Введите название курса"),
        description: z.string(),
      }),
    },
    onSubmit: async ({ value }) => {
      try {
        const course = await api.teacher.createCourse({
          ...value,
          title: value.title.trim(),
        });
        clear();
        router.push(formatEndpoint(Endpoint.COURSE, [course.id]));
      } catch (error) {
        toast({
          title: "Не удалось создать курс",
          description: getApiErrorMessage(error),
          variant: "warning",
        });
      }
    },
  });

  const [isUploading, setIsUploading] = useState(false);
  const hasChanges = useStore(form.store, ({ values }) =>
    Boolean(values.img_url || values.title || values.description),
  );
  useModalDraft(isUploading || hasChanges);

  return (
    <form
      className="flex flex-col gap-4 w-full"
      onSubmit={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isUploading) return;
        const element = e.currentTarget;
        await form.handleSubmit();
        if (!form.state.values.title.trim())
          element.querySelector<HTMLInputElement>("input#title")?.focus();
      }}
    >
      <div className="flex flex-col gap-3 w-full">
        <div className="flex flex-col gap-2 w-full">
          <Typography.Body bold className="text-dark-gray select-none">
            Изображение курса
          </Typography.Body>
          <CoverUpload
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

      <ModalSaveButton disabled={isUploading} type="submit">
        Создать
      </ModalSaveButton>
    </form>
  );
};

export const AddCourse = () => {
  const { addModal } = useModals();
  const { role } = useAuth();

  const handle = (event: MouseEvent<HTMLButtonElement>) => {
    // Some browsers do not focus buttons on pointer activation.
    event.currentTarget.focus({ preventScroll: true });
    addModal({
      title: "Создать курс",
      maxWidth: "700px",
      fields: <CourseCreateForm />,
    });
  };

  if (role === undefined || role === RoleType.STUDENT) {
    return <></>;
  }

  return (
    <Button
      variant="primary"
      size="small"
      className="min-h-11 max-w-full whitespace-normal wrap-anywhere"
      onClick={handle}
    >
      Создать
    </Button>
  );
};
