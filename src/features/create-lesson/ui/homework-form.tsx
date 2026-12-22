"use client";
import { codeError } from "@/src/entity/homework";
import { CodeSettings, useCodeHomeworkDraft } from "./code/settings";
import { HomeworkPractice } from "./homework-practice";
import { ModuleProps } from "@/src/entity/module";
import { api } from "@/src/shared/api";
import type { HomeworkH5pActivityDTO } from "@/src/shared/api/dto/teacher.dto";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { HomeworkSubmissionFormat } from "@/src/shared/api/enum/homework-submission-format.enum";
import { Pair } from "@/src/shared/ui/select/pair";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { MultiSelect } from "@/src/shared/ui/select";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useState } from "react";
import { Label } from "@/src/shared/ui/label";
import { RichEditor } from "@/src/shared/ui/rich-editor";
import { LumiEditor } from "@/src/shared/ui/rich-editor/lumi-editor";

interface HomeworkFormProps extends ModuleProps {
  lessonTitle: string;
}

export const HomeworkForm: React.FC<HomeworkFormProps> = ({
  module,
  lessonTitle,
}) => {
  const { clear } = useModals();
  const [kind, setKind] = useState<"regular" | "h5p" | "code">("regular");
  const code = useCodeHomeworkDraft(kind === "code");
  const [h5p, setH5p] = useState<HomeworkH5pActivityDTO>();
  const [description, setDescription] = useState<string>("");
  const [allowedFormats, setAllowedFormats] = useState<Pair<string, string>[]>(
    [],
  );
  const [deadline, setDeadline] = useState<string>("");

  const [saving, setSaving] = useState(false);

  useModalDraft(
    Boolean(
      code.dirty ||
      lessonTitle ||
      description ||
      h5p ||
      deadline ||
      allowedFormats.length,
    ),
  );
  const regularReady = description.trim() && allowedFormats.length > 0;
  const ready = Boolean(
    deadline &&
    (kind === "h5p"
      ? h5p
      : kind === "code"
        ? description.trim() && code.ready
        : regularReady),
  );

  const formatOptions: Pair<string, string>[] = [
    { label: "Файлы", value: HomeworkSubmissionFormat.FILES },
    { label: "Текст", value: HomeworkSubmissionFormat.TEXT },
    { label: "Видео", value: HomeworkSubmissionFormat.VIDEO },
    { label: "Фото", value: HomeworkSubmissionFormat.PHOTO },
  ];

  const handleSave = async () => {
    if (!ready || saving) return;

    setSaving(true);
    try {
      const position = (module.materials?.length || 0) + 1;

      const deadlineISO = new Date(deadline + "Z").toISOString();

      if (kind === "code") {
        await api.teacher.createCodeLesson(module.course_id, module.id, {
          title: lessonTitle,
          position,
          description,
          deadline: deadlineISO,
          allowed_formats: [HomeworkSubmissionFormat.CODE],
          code_config: code.value,
        });
      } else if (kind === "h5p" && h5p) {
        await api.h5p.createHomework(module.course_id, module.id, {
          title: lessonTitle,
          position,
          description,
          deadline: deadlineISO,
          h5p_activity: h5p,
        });
      } else {
        const material = await api.teacher.createMaterial(
          module.course_id,
          module.id,
          {
            type: MaterialType.TEXT,
            title: lessonTitle,
            position,
            content_url: null,
            text_content: null,
            transcript: null,
          },
        );

        await api.teacher.createHomework(
          module.course_id,
          module.id,
          material.id,
          {
            description,
            allowed_formats: allowedFormats.map(
              (f) => f.value as HomeworkSubmissionFormat,
            ),
            deadline: deadlineISO,
          },
        );
      }
      clear();
      toast({
        title: "Успешно",
        description: "Домашнее задание создано",
        variant: "success",
      });

      window.location.reload();
    } catch (error) {
      toast({
        title: "Ошибка",
        description:
          kind === "code"
            ? codeError(error)
            : "Не удалось создать урок и домашнее задание",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <Input
        placeholder="Название урока"
        value={lessonTitle}
        disabled
        className="bg-base-100"
      />
      <fieldset disabled={saving} className="space-y-2">
        <legend className="px-1 font-medium text-dark-gray">
          Тип домашнего задания
        </legend>
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-base-border bg-base-raised p-1">
          {(
            [
              ["regular", "Обычный"],
              ["code", "Код"],
              ...(process.env.NEXT_PUBLIC_LUMI_HOMEWORK === "1"
                ? [["h5p", "H5P"] as const]
                : []),
            ] as const
          ).map(([value, text]) => (
            <Button
              key={value}
              type="button"
              aria-pressed={kind === value}
              variant={kind === value ? "primary" : "ghost"}
              className="h-8 rounded-md px-3 text-sm"
              onClick={() => setKind(value)}
            >
              {text}
            </Button>
          ))}
        </div>
      </fieldset>
      <RichEditor
        label="Описание задания"
        showExistingH5p={kind !== "h5p"}
        value={description}
        onChange={setDescription}
        maxLength={5000}
      />
      {kind !== "h5p" && process.env.NEXT_PUBLIC_H5P_PLAYER_ORIGIN && (
        <HomeworkPractice description={description} onChange={setDescription} />
      )}
      {kind === "code" ? (
        <CodeSettings {...code} />
      ) : kind === "h5p" ? (
        <section aria-label="Упражнение H5P" className="min-w-0 space-y-2">
          <p className="px-1 font-medium text-dark-gray">Упражнение H5P</p>
          {h5p && <p>{h5p.title || "Упражнение сохранено"}</p>}
          <LumiEditor
            courseId={module.course_id}
            contentId={h5p?.id}
            onSaved={setH5p}
          />
        </section>
      ) : (
        <div className="flex flex-col gap-2">
          <Label className="text-black">Разрешённые форматы:</Label>
          <MultiSelect
            isMulti
            options={formatOptions}
            value={allowedFormats}
            onChange={(newValue) =>
              setAllowedFormats(
                (newValue as Pair<string, string>[] | null) || [],
              )
            }
            placeholder="Выберите форматы..."
          />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label className="text-black">Дедлайн (UTC):</Label>
        <Input
          type="datetime-local"
          value={deadline}
          onChange={(e) => setDeadline(e.currentTarget.value)}
          placeholder="Выберите дату и время"
        />
      </div>
      <div className="flex justify-end w-full">
        <ModalSaveButton
          variant="primary"
          onClick={handleSave}
          disabled={saving || !ready}
          className="w-min"
        />
      </div>
    </div>
  );
};
