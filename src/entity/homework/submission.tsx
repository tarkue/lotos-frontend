"use client";
import { Download } from "lucide-react";
import type { HomeworkSubmissionResponseDTO } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { downloadFile } from "@/src/shared/ui/private-file";
import { Typography } from "@/src/shared/ui/typography";
import { CodeResults } from "./code-results";

export function SubmissionContent({
  submission,
}: {
  submission: HomeworkSubmissionResponseDTO;
}) {
  const { files, text_answer, code_results } = submission;
  return (
    <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
      <Typography.Subtitle>
        {code_results ? "Код решения" : "Отправленный ответ"}
      </Typography.Subtitle>
      {text_answer && (
        <div className="whitespace-pre-wrap rounded-xl bg-base-raised p-3">
          {code_results ? <code>{text_answer}</code> : text_answer}
        </div>
      )}
      {code_results && <CodeResults results={code_results} />}
      {files.map((file) => (
        <div
          className="flex flex-wrap items-center justify-between gap-2"
          key={file.id}
        >
          <span className="min-w-0">{file.original_filename}</span>
          <Button
            type="button"
            variant="secondary"
            aria-label={`Скачать ${file.original_filename}`}
            onClick={() => downloadFile(file)}
          >
            <Download size={18} aria-hidden />
            Скачать
          </Button>
        </div>
      ))}
    </div>
  );
}
