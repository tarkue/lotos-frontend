"use client";
import { codeError } from "@/src/entity/homework";
import { CodeSettings, useCodeHomeworkDraft } from "./code/settings";
import { HomeworkPractice } from "./homework-practice";
import { ModuleProps } from "@/src/entity/module";
import { api, getApiErrorMessage } from "@/src/shared/api";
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
import { useId, useState } from "react";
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
  const [materialId, setMaterialId] = useState<number>();
  const [error, setError] = useState("");
  const controlId = useId();

  useModalDraft(
    Boolean(
      code.dirty ||
      lessonTitle ||
      description ||
      h5p ||
      deadline ||
      allowedFormats.length,
    ),
    saving,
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
    setError("");
    let createdId = materialId;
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
        if (!createdId) {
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

          createdId = material.id;
          setMaterialId(createdId);
        }
        const formats = allowedFormats.map(
          (f) => f.value as HomeworkSubmissionFormat,
        );
        // POST may have succeeded before the response was lost. Check our new material first.
        const existing = materialId
          ? await api.teacher.getHomeworkForMaterial(
              module.course_id,
              module.id,
              materialId,
            )
          : [];
        if (!existing.length) {
          await api.teacher.createHomework(
            module.course_id,
            module.id,
            createdId,
            {
              description,
              allowed_formats: formats,
              deadline: deadlineISO,
            },
          );
        } else if (
          !existing.some(
            (item) =>
              item.description === description &&
              Date.parse(item.deadline) === Date.parse(deadlineISO) &&
              item.allowed_formats.length === formats.length &&
              formats.every((f) => item.allowed_formats.includes(f)),
          )
        ) {
          setError(
            "В уроке уже есть другое задание. Закройте окно и проверьте созданный урок.",
          );
          return;
        }
      }
      clear();
      toast({
        title: "Успешно",
        description: "Домашнее задание создано",
        variant: "success",
      });

      window.location.reload();
    } catch (error) {
      const message =
        kind === "code" ? codeError(error) : getApiErrorMessage(error);
      setError(
        createdId
          ? "Урок создан. Не удалось подтвердить сохранение задания. " + message
          : message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 w-full">
      <Input
        placeholder="Название урока"
        value={lessonTitle}
        disabled
        className="bg-base-100"
      />
      <fieldset
        disabled={saving || Boolean(materialId)}
        className="min-w-0 space-y-2"
      >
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
              className="min-h-11 rounded-md px-3 text-sm"
              onClick={() => setKind(value)}
            >
              {text}
            </Button>
          ))}
        </div>
      </fieldset>
      <div inert={saving} className="min-w-0 space-y-4">
        <RichEditor
          label="Описание задания"
          showExistingH5p={kind !== "h5p"}
          value={description}
          onChange={setDescription}
          maxLength={5000}
        />
        {kind !== "h5p" && process.env.NEXT_PUBLIC_H5P_PLAYER_ORIGIN && (
          <HomeworkPractice
            description={description}
            onChange={setDescription}
          />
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
            <Label htmlFor={controlId + "-formats"} className="text-black">
              Разрешённые форматы
            </Label>
            <MultiSelect
              inputId={controlId + "-formats"}
              instanceId={controlId + "-formats"}
              isDisabled={saving}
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
          <Label htmlFor={controlId + "-deadline"} className="text-black">
            Срок сдачи (UTC)
          </Label>
          <Input
            id={controlId + "-deadline"}
            disabled={saving}
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.currentTarget.value)}
            placeholder="Выберите дату и время"
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-red [overflow-wrap:anywhere]">
          {error}
        </p>
      )}
      <div className="flex justify-end w-full">
        <ModalSaveButton
          variant="primary"
          onClick={handleSave}
          loading={saving}
          disabled={!ready}
          className="w-min"
        />
      </div>
    </div>
  );
};
