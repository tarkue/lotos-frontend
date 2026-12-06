"use client";

import { useId } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { Label } from "@/src/shared/ui/label";
import { RadioButton, RadioGroup } from "@/src/shared/ui/radio";
import { TextArea } from "@/src/shared/ui/textarea";
import {
  PdfPicker,
  errorMessage,
  pdfError,
} from "@/src/features/document-requests/file";

const audiences = [
  { value: "groups", label: "По группам" },
  { value: "all", label: "Все пользователи" },
] as const;

function parseGroups(value: string) {
  return [
    ...new Set(
      value
        .split(",")
        .map((group) => group.trim())
        .filter(Boolean),
    ),
  ];
}

const details = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(4000),
    audience: z.enum(["groups", "all"]),
    groupNames: z.string(),
    files: z
      .array(z.instanceof(File))
      .refine((files) => files.length === 1 && !pdfError(files)),
  })
  .refine(
    ({ audience, groupNames }) => {
      if (audience === "all") return true;
      const groups = parseGroups(groupNames);
      return (
        groups.length > 0 &&
        groups.length <= 200 &&
        groups.every((group) => group.length <= 100)
      );
    },
    {
      path: ["groupNames"],
      message: "Укажите названия групп, до 100 символов на группу.",
    },
  );

type Values = z.infer<typeof details>;

export function Publish({ onPublished }: { onPublished: () => void }) {
  const id = useId();
  const publish = useMutation({
    mutationFn: ({ files, groupNames, audience, title, description }: Values) =>
      api.documents.publish(
        {
          title: title.trim(),
          description: description.trim(),
          audience,
          groups: audience === "groups" ? parseGroups(groupNames) : [],
        },
        files[0],
      ),
    onSuccess: onPublished,
  });
  const defaultValues: Values = {
    title: "",
    description: "",
    audience: "groups",
    groupNames: "",
    files: [],
  };
  const form = useForm({
    defaultValues,
    validators: { onChange: details, onSubmit: details },
    onSubmit: ({ value }) => publish.mutateAsync(value).catch(() => undefined),
  });

  return (
    <form
      className="rounded-2xl bg-white p-4 sm:p-6 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <h2 className="text-xl font-medium">Новый запрос</h2>
      <fieldset
        disabled={publish.isPending}
        className="flex min-w-0 flex-col gap-4"
      >
        <form.Field name="title">
          {(field) => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={id + "-title"}>Заголовок</Label>
              <Input
                id={id + "-title"}
                placeholder="Название запроса"
                required
                maxLength={160}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
              />
            </div>
          )}
        </form.Field>
        <form.Field name="description">
          {(field) => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={id + "-description"}>Описание</Label>
              <TextArea
                id={id + "-description"}
                placeholder="Укажите, какой документ нужно загрузить"
                required
                maxLength={4000}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
              />
            </div>
          )}
        </form.Field>
        <form.Field name="audience">
          {(field) => (
            <fieldset className="flex min-w-0 flex-col gap-2">
              <legend className="font-medium text-dark-gray">Получатели</legend>
              <RadioGroup className="mt-2">
                {audiences.map(({ value, label }) => {
                  const optionId = id + "-" + value;
                  return (
                    <div key={value} className="flex items-center gap-2">
                      <RadioButton
                        id={optionId}
                        name={id + "-audience"}
                        value={value}
                        checked={field.state.value === value}
                        onChange={() => field.handleChange(value)}
                      />
                      <Label htmlFor={optionId} className="cursor-pointer">
                        {label}
                      </Label>
                    </div>
                  );
                })}
              </RadioGroup>
              {field.state.value === "groups" && (
                <form.Field name="groupNames">
                  {(groups) => (
                    <div className="flex flex-col gap-2">
                      <Label htmlFor={id + "-group-names"}>Группы</Label>
                      <Input
                        id={id + "-group-names"}
                        placeholder="Например, РИ-32, РИ-33"
                        aria-describedby={id + "-groups-hint"}
                        required
                        value={groups.state.value}
                        onChange={(e) => groups.handleChange(e.target.value)}
                        onBlur={groups.handleBlur}
                      />
                      <p
                        id={id + "-groups-hint"}
                        className="text-sm text-dark-gray"
                      >
                        Введите названия групп как в профиле. Несколько групп
                        укажите через запятую.
                      </p>
                    </div>
                  )}
                </form.Field>
              )}
            </fieldset>
          )}
        </form.Field>
        <form.Field name="files">
          {(field) => (
            <fieldset className="min-w-0 space-y-2">
              <legend className="font-medium text-dark-gray">
                Шаблон документа
              </legend>
              <PdfPicker
                files={field.state.value}
                onChange={field.handleChange}
              />
            </fieldset>
          )}
        </form.Field>
        <form.Subscribe
          selector={(state) => details.safeParse(state.values).success}
        >
          {(ready) => (
            <Button
              type="submit"
              variant="primary"
              className="w-min"
              disabled={!ready || publish.isPending}
            >
              {publish.isPending ? "Публикация…" : "Опубликовать"}
            </Button>
          )}
        </form.Subscribe>
      </fieldset>
      {publish.isError && (
        <p role="alert" className="text-red">
          {errorMessage(publish.error)}
        </p>
      )}
    </form>
  );
}
