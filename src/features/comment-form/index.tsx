import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { Input } from "@/src/shared/ui/input";
import { toast } from "@/src/shared/ui/toast";
import { createFieldProps } from "@/src/shared/libs/form-utils";
import { getClientSideCookie } from "@/src/shared/libs/cookie";
import { createFormHook, createFormHookContexts } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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

export const CommentSendForm = ({
  courseId,
  moduleId,
  materialId,
}: {
  courseId: number;
  moduleId: number;
  materialId: number;
}) => {
  const queryClient = useQueryClient();
  const accessToken = getClientSideCookie("access_token");

  const createCommentMutation = useMutation({
    mutationFn: async (content: string) =>
      api.student.createCommentForMaterial(
        courseId,
        moduleId,
        materialId,
        {
          content,
        },
        { accessToken },
      ),
    onSuccess: () => {
      // Инвалидируем кэш комментариев, чтобы обновить список
      queryClient.invalidateQueries({
        queryKey: ["Comments", courseId, moduleId, materialId],
      });
    },
  });

  const form = useAppForm({
    defaultValues: {
      content: "",
    },
    validators: {
      onChange: z.object({
        content: z
          .string()
          .trim()
          .min(1, { error: "Вы ничего не ввели..." })
          .max(2000, { error: "Вы превысили лимит в 2000" }),
      }),
    },
    onSubmit: async (data) => {
      try {
        await createCommentMutation.mutateAsync(data.value.content.trim());
        form.reset();
      } catch {
        toast({
          title: "Ошибка отправки",
          description: "Попробуйте ввести данные заново.",
          variant: "warning",
        });
      }
    },
  });

  return (
    <form
      className="flex w-full items-start gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await form.handleSubmit();
      }}
    >
      <form.AppField {...createFieldProps("content", "Оставить комментарий", "text")} />
      <form.Button
        type="submit"
        variant="ghost"
        className="size-12 shrink-0 px-0 hover:bg-base-raised disabled:opacity-50"
        aria-label="Отправить комментарий"
        aria-busy={createCommentMutation.isPending}
        disabled={createCommentMutation.isPending}
      >
        <Icon glyph="send" size="24" color="black" />
      </form.Button>
    </form>
  );
};
