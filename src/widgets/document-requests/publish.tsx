"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import {
  PdfPicker,
  errorMessage,
  pdfError,
} from "@/src/features/document-requests/file";
import { FetchError } from "./common";

export function Publish({ onPublished }: { onPublished: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<"all" | "groups">("groups");
  const [selected, setSelected] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const groups = useQuery({
    queryKey: ["document-groups"],
    queryFn: () => api.documents.groups(),
    enabled: scope === "groups",
  });
  const publish = useMutation({
    mutationFn: () =>
      api.documents.publish(
        {
          title,
          description,
          audience: scope,
          groups: scope === "groups" ? selected : [],
        },
        files[0],
      ),
    onSuccess: onPublished,
  });
  const ready =
    !!title.trim() &&
    !!description.trim() &&
    !!files.length &&
    !pdfError(files) &&
    (scope === "all" ||
      (groups.isSuccess &&
        selected.length &&
        selected.every((group) => groups.data.includes(group))));
  return (
    <form
      className="rounded-2xl bg-white p-4 sm:p-6 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !publish.isPending) publish.mutate();
      }}
    >
      <h2 className="text-xl font-medium">Новый запрос</h2>
      <fieldset disabled={publish.isPending} className="space-y-4 min-w-0">
        <label className="block">
          Заголовок
          <Input
            required
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="block">
          Описание
          <TextArea
            required
            value={description}
            maxLength={4000}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <fieldset className="space-y-2">
          <legend>Получатели</legend>
          <p className="text-sm text-dark-gray">
            Группы берём из профилей пользователей.
          </p>
          <label className="flex gap-2">
            <input
              type="radio"
              name="audience"
              checked={scope === "groups"}
              onChange={() => setScope("groups")}
            />
            Выбранные группы
          </label>
          <label className="flex gap-2">
            <input
              type="radio"
              name="audience"
              checked={scope === "all"}
              onChange={() => setScope("all")}
            />
            Все пользователи
          </label>
          {scope === "groups" &&
            (groups.isError ? (
              <FetchError error={groups.error} retry={() => groups.refetch()} />
            ) : groups.isPending ? (
              <p>Загрузка групп…</p>
            ) : groups.data.length ? (
              <div className="max-h-52 overflow-y-auto border rounded-lg p-3">
                {groups.data.map((group) => (
                  <label
                    key={group}
                    className="flex items-start gap-2 break-all"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(group)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, group]
                            : selected.filter((g) => g !== group),
                        )
                      }
                    />
                    {group}
                  </label>
                ))}
              </div>
            ) : (
              <p>Пользователи ещё не указали группы в профиле.</p>
            ))}
        </fieldset>
        <fieldset>
          <legend>Шаблон документа</legend>
          <PdfPicker files={files} onChange={setFiles} />
        </fieldset>
        <Button type="submit" disabled={!ready || publish.isPending}>
          {publish.isPending ? "Публикация…" : "Опубликовать"}
        </Button>
      </fieldset>
      {publish.isError && (
        <p role="alert" className="text-red">
          {errorMessage(publish.error)}
        </p>
      )}
    </form>
  );
}
