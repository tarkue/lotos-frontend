"use client";
import {
  CodeSettings,
  useCodeHomeworkDraft,
} from "@/src/features/code-homework/settings";
import { codeError } from "@/src/features/code-homework/error";
import { ModuleProps } from "@/src/entity/module";
import { api } from "@/src/shared/api";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { HomeworkSubmissionFormat } from "@/src/shared/api/enum/homework-submission-format.enum";
import { Pair } from "@/src/shared/ui/select/pair";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { MultiSelect } from "@/src/shared/ui/select";
import { useModals } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useState } from "react";
import { Label } from "@/src/shared/ui/label";
import { RichEditor } from "@/src/shared/ui/rich-editor";

interface HomeworkFormProps extends ModuleProps {
  lessonTitle: string;
}

export const HomeworkForm: React.FC<HomeworkFormProps> = ({
  module,
  lessonTitle,
}) => {
  const { clear } = useModals();
  const [description, setDescription] = useState<string>("");
  const [allowedFormats, setAllowedFormats] = useState<Pair<string, string>[]>(
    [],
  );
  const [deadline, setDeadline] = useState<string>("");

  const codeDraft = useCodeHomeworkDraft();
  const code = codeDraft.enabled ? codeDraft.value : null;
  const [saving, setSaving] = useState(false);
  const formatsReady = code ? codeDraft.ready : allowedFormats.length > 0;

  const formatOptions: Pair<string, string>[] = [
    { label: "Файлы", value: HomeworkSubmissionFormat.FILES },
    { label: "Текст", value: HomeworkSubmissionFormat.TEXT },
    { label: "Видео", value: HomeworkSubmissionFormat.VIDEO },
    { label: "Фото", value: HomeworkSubmissionFormat.PHOTO },
  ];

  const handleSave = async () => {
    if (!description.trim()) {
      return;
    }

    if (!formatsReady || saving) {
      return;
    }

    if (!deadline) {
      return;
    }

    setSaving(true);
    try {
      const position = (module.materials?.length || 0) + 1;

      const deadlineISO = new Date(deadline + "Z").toISOString();

      if (code) {
        await api.teacher.createCodeLesson(module.course_id, module.id, {
          title: lessonTitle,
          position,
          description,
          deadline: deadlineISO,
          allowed_formats: [HomeworkSubmissionFormat.CODE],
          code_config: code,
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
        description: "Лекция и домашнее задание созданы",
        variant: "success",
      });

      window.location.reload();
    } catch (error) {
      toast({
        title: "Ошибка",
        description: code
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
      <div className="flex flex-col gap-2 w-full">
        <RichEditor
          label="Описание задания"
          value={description}
          onChange={setDescription}
          maxLength={5000}
          allowH5p
          h5pCourseId={module.course_id}
        />
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={!!code}
          onChange={(e) => codeDraft.setEnabled(e.target.checked)}
        />
        Проверка программирования
      </label>
      {code ? (
        <CodeSettings {...codeDraft} />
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
        <Button
          variant="primary"
          onClick={handleSave}
          disabled={saving || !description.trim() || !formatsReady || !deadline}
          className="w-min"
        >
          Сохранить
        </Button>
      </div>
    </div>
  );
};
