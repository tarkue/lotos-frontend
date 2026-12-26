"use client";
import { useCallback, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useHomeworkDraft } from "@/src/entity/homework";
import { api, getApiErrorMessage } from "@/src/shared/api";
import {
  getAcceptForFormats,
  HomeworkSubmissionFormat,
  type HomeworkStudentItemResponseDTO,
  type HomeworkSubmissionResponseDTO,
} from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { TextArea } from "@/src/shared/ui/textarea";
import { UploadFile } from "@/src/shared/ui/upload-file";

export function HomeworkSubmissionAction({
  homework,
  onSuccess,
}: {
  homework: HomeworkStudentItemResponseDTO;
  onSuccess: (answer: HomeworkSubmissionResponseDTO) => void;
}) {
  const { course_id, module_id, material_id, id, allowed_formats, submission } =
    homework;
  const hasText = allowed_formats.includes(HomeworkSubmissionFormat.TEXT);
  const accept = getAcceptForFormats(allowed_formats);
  const [files, setFiles] = useState<File[]>([]);
  const picker = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  const [draft, setDraft] = useHomeworkDraft(homework);
  const text = hasText ? (draft ?? submission?.text_answer ?? "") : "";
  const submit = useMutation({
    mutationFn: () => {
      const data = new FormData();
      if (text.trim()) data.append("text_answer", text.trim());
      for (const file of files) data.append("files", file);
      return api.student.submitHomework(
        course_id,
        module_id,
        material_id,
        id,
        data,
      );
    },
    onSuccess: (answer) => {
      setDraft(undefined);
      onSuccess(answer);
    },
    retry: false,
  });
  const { reset } = submit;
  const onFilesChange = useCallback(
    (next: File[]) => {
      // Removing a focused file also removes its button from the document.
      if (
        next.length < count.current &&
        document.activeElement === document.body
      )
        picker.current?.focus();
      if (next.length !== count.current) reset();
      count.current = next.length;
      setFiles(next);
    },
    [reset],
  );
  if (!accept && !hasText)
    return <p role="status">Формат ответа недоступен.</p>;
  return (
    <form
      className="min-w-0 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!submit.isPending && (text.trim() || files.length)) submit.mutate();
      }}
    >
      {Boolean(submission?.files.length) && (
        <p className="text-sm text-dark-gray">
          Новый ответ заменит прежний вместе с файлами. Прикрепите нужные файлы
          заново.
        </p>
      )}
      {hasText && (
        <TextArea
          rows={5}
          label="Текстовый ответ"
          value={text}
          readOnly={submit.isPending}
          onChange={(event) => {
            setDraft(event.target.value);
            if (submit.isError) submit.reset();
          }}
        />
      )}
      {accept && (
        <fieldset disabled={submit.isPending} className="min-w-0">
          <legend className="mb-2 font-semibold">Прикрепить файлы</legend>
          <UploadFile
            accept={accept}
            multiple
            ref={picker}
            onFilesChange={onFilesChange}
            disabled={submit.isPending}
          />
        </fieldset>
      )}
      {submit.isError && (
        <p role="alert" className="text-red [overflow-wrap:anywhere]">
          {getApiErrorMessage(submit.error)}
        </p>
      )}
      <Button
        type="submit"
        className="w-full @lg:w-auto"
        disabled={!files.length && !text.trim()}
        aria-disabled={submit.isPending}
        aria-busy={submit.isPending}
      >
        {submit.isPending ? "Отправляем…" : "Отправить задание"}
      </Button>
    </form>
  );
}
