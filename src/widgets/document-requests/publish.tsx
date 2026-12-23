"use client";

import { useId, useRef, useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { useModalDraft } from "@/src/shared/ui/modal";
import { Checkbox } from "@/src/shared/ui/checkbox";
import { Input } from "@/src/shared/ui/input";
import { Label } from "@/src/shared/ui/label";
import { RadioButton, RadioGroup } from "@/src/shared/ui/radio";
import { TextArea } from "@/src/shared/ui/textarea";
import {
  PdfPicker,
  errorMessage,
  pdfError,
} from "@/src/features/document-requests/file";

import { FetchError } from "./common";

function blankError(value: string) {
  return value && !value.trim()
    ? "Введите текст, не только пробелы"
    : undefined;
}

const audiences = [
  { value: "all", label: "Все пользователи" },
  { value: "groups", label: "По группам" },
] as const;

function currentGroups(selected: string[], available: string[]) {
  return selected.every((name) => available.includes(name));
}
export function GroupPicker({
  groups,
  value,
  onChange,
}: {
  groups: string[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const focusAfterReset = useRef(false);
  const searchable = groups.length > 5;
  const query = searchable ? search.trim().toLowerCase() : "";
  const visible = groups.filter((name) => name.toLowerCase().includes(query));
  if (!currentGroups(value, groups))
    return (
      <div role="alert">
        Список групп изменился.{" "}
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            focusAfterReset.current = true;
            setSearch("");
            onChange([]);
          }}
        >
          Выбрать заново
        </Button>
      </div>
    );
  if (!groups.length) return <p role="status">Нет доступных групп</p>;
  return (
    <fieldset aria-describedby={id} className="min-w-0 space-y-2">
      <legend>Группы</legend>
      <p id={id} className="text-sm text-dark-gray">
        Выберите от 1 до 200 групп
      </p>
      <p role="status" className="text-sm font-semibold wrap-anywhere">
        Выбрано: {value.length}
        {value.length > 0 && (
          <span className="block font-normal">
            {value.slice(0, 3).join(" · ")}
            {value.length > 3 && " …"}
          </span>
        )}
      </p>
      {searchable && (
        <>
          <Input
            id={id + "-search"}
            type="search"
            placeholder="Найти группу"
            aria-label="Найти группу"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
          {search && (
            <Button
              type="button"
              variant="muted"
              onClick={() => {
                setSearch("");
                document.getElementById(id + "-search")?.focus();
              }}
            >
              Сбросить поиск
            </Button>
          )}
        </>
      )}
      <div className="max-h-48 overflow-auto rounded-lg bg-base p-2">
        {!visible.length && <p role="status">Группы не найдены</p>}
        {visible.map((name, index) => (
          <div
            key={name}
            className="flex items-center gap-3 px-2 hover:bg-white"
          >
            <Checkbox
              ref={(node) => {
                if (node && index === 0 && focusAfterReset.current) {
                  focusAfterReset.current = false;
                  node.focus();
                }
              }}
              id={id + "-group-" + index}
              checked={value.includes(name)}
              disabled={value.length >= 200 && !value.includes(name)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...value, name]
                    : value.filter((n) => n !== name),
                )
              }
            />
            <label
              htmlFor={id + "-group-" + index}
              className="flex min-h-11 flex-1 min-w-0 items-center cursor-pointer wrap-anywhere"
            >
              {name.replace(/ (\d+)$/, " $1")}
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

const details = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(4000),
    audience: z.enum(["groups", "all"]),
    groupNames: z.array(z.string()),
    files: z
      .array(z.instanceof(File))
      .refine((files) => files.length === 1 && !pdfError(files)),
  })
  .refine(
    ({ audience, groupNames }) =>
      audience === "all" ||
      (groupNames.length > 0 &&
        groupNames.length <= 200 &&
        groupNames.every((name) => name.length > 0 && name.length <= 100)),
    { path: ["groupNames"], message: "Выберите хотя бы одну группу." },
  );

type Values = z.infer<typeof details>;

class OfflinePublication extends Error {}

function revealError(node: HTMLParagraphElement | null) {
  node?.focus({ preventScroll: true });
  node?.scrollIntoView({ block: "nearest" });
}

export function Publish({
  onPublished,
  documents = api.documents,
}: {
  onPublished: () => void;
  documents?: Pick<typeof api.documents, "groups" | "publish">;
}) {
  const id = useId();
  const groups = useQuery({
    queryKey: ["document-groups"],
    queryFn: () => documents.groups(),
    retry: false,
    gcTime: 0,
  });
  const validAudience = ({ audience, groupNames }: Values) =>
    audience === "all" ||
    (groups.isSuccess && currentGroups(groupNames, groups.data));
  const publish = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async ({
      files,
      groupNames,
      audience,
      title,
      description,
    }: Values) => {
      if (!navigator.onLine)
        throw new OfflinePublication(
          "Нет подключения. Проверьте сеть и повторите публикацию.",
        );
      return documents.publish(
        {
          title: title.trim(),
          description: description.trim(),
          audience,
          groups: audience === "groups" ? groupNames : [],
        },
        files[0],
      );
    },
    onSuccess: onPublished,
    onError: (error, values) => {
      if (error instanceof OfflinePublication) return;
      if (values.audience === "groups") void groups.refetch();
    },
  });
  const defaultValues: Values = {
    title: "",
    description: "",
    audience: "groups",
    groupNames: [],
    files: [],
  };
  const form = useForm({
    defaultValues,
    validators: { onChange: details, onSubmit: details },
    onSubmit: async ({ value }) => {
      if (validAudience(value))
        await publish.mutateAsync(value).catch(() => undefined);
    },
  });

  const dirty = useStore(form.store, ({ values }) =>
    Boolean(
      values.title ||
      values.description ||
      values.files.length ||
      values.groupNames.length ||
      values.audience === "all",
    ),
  );
  useModalDraft(dirty, publish.isPending);
  return (
    <form
      className="min-w-0 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!publish.isPending) void form.handleSubmit();
      }}
    >
      <fieldset
        disabled={publish.isPending}
        className="flex min-w-0 flex-col gap-4"
      >
        <form.Field name="title">
          {(field) => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={id + "-title"}>Заголовок</Label>
              <Input
                aria-invalid={!!blankError(field.state.value)}
                aria-describedby={id + "-title-error"}
                id={id + "-title"}
                placeholder="Название запроса"
                required
                maxLength={160}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
              />
              <span
                className="text-red text-sm empty:hidden"
                id={id + "-title-error"}
                role="alert"
              >
                {blankError(field.state.value)}
              </span>
            </div>
          )}
        </form.Field>
        <form.Field name="description">
          {(field) => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={id + "-description"}>Описание</Label>
              <TextArea
                aria-invalid={!!blankError(field.state.value)}
                aria-describedby={id + "-description-error"}
                id={id + "-description"}
                placeholder="Что нужно сделать?"
                required
                maxLength={4000}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
              />
              <span
                className="text-red text-sm empty:hidden"
                id={id + "-description-error"}
                role="alert"
              >
                {blankError(field.state.value)}
              </span>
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
                      <label
                        htmlFor={optionId}
                        className="cursor-pointer min-h-11 flex items-center"
                      >
                        {label}
                      </label>
                    </div>
                  );
                })}
              </RadioGroup>
              {field.state.value === "groups" && (
                <form.Field name="groupNames">
                  {(selection) =>
                    groups.isPending ? (
                      <p role="status">Загрузка групп…</p>
                    ) : groups.isError ? (
                      <FetchError
                        error={groups.error}
                        retry={() => groups.refetch()}
                      />
                    ) : (
                      <GroupPicker
                        groups={groups.data}
                        value={selection.state.value}
                        onChange={(next) => {
                          if (publish.isError) publish.reset();
                          selection.handleChange(next);
                        }}
                      />
                    )
                  }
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
                disabled={publish.isPending}
                files={field.state.value}
                onChange={field.handleChange}
              />
            </fieldset>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values}>
          {(values) => (
            <Button
              type="submit"
              variant="primary"
              className="w-min"
              disabled={
                !details.safeParse(values).success ||
                !validAudience(values) ||
                publish.isPending
              }
            >
              {publish.isPending ? "Публикация…" : "Опубликовать"}
            </Button>
          )}
        </form.Subscribe>
      </fieldset>
      {publish.isError && (
        <p ref={revealError} tabIndex={-1} role="alert" className="text-red">
          {publish.error instanceof OfflinePublication
            ? publish.error.message
            : errorMessage(publish.error)}
        </p>
      )}
    </form>
  );
}
