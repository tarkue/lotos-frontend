"use client";
import { ModuleProps } from "@/src/entity/module";
import { api } from "@/src/shared/api";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { Button } from "@/src/shared/ui/button";
import { useModalDraft, useModals } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useState } from "react";
import { RichEditor } from "@/src/shared/ui/rich-editor";

interface LectureFormProps extends ModuleProps {
  lessonTitle: string;
}

export const LectureForm: React.FC<LectureFormProps> = ({
  module,
  lessonTitle,
}) => {
  const { clear } = useModals();
  const [textContent, setTextContent] = useState<string>("");

  useModalDraft(Boolean(lessonTitle || textContent));

  const handleSave = async () => {
    if (!textContent.trim()) {
      toast({
        title: "Ошибка",
        description: "Необходимо ввести содержимое лекции",
        variant: "warning",
      });
      return;
    }

    try {
      const position = (module.materials?.length || 0) + 1;

      await api.teacher.createMaterial(module.course_id, module.id, {
        type: MaterialType.TEXT,
        title: lessonTitle,
        position,
        content_url: null,
        text_content: textContent,
        transcript: null,
      });

      clear();
      toast({
        title: "Успешно",
        description: "Лекция создана",
        variant: "success",
      });

      window.location.reload();
    } catch {
      toast({
        title: "Ошибка",
        description: "Не удалось создать урок",
        variant: "error",
      });
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <RichEditor
        label="Содержимое лекции"
        value={textContent}
        onChange={setTextContent}
        rows={9}
      />

      <div className="flex justify-end w-full gap-2">
        <Button
          variant="primary"
          onClick={handleSave}
          disabled={!textContent.trim()}
          className="w-min"
        >
          Сохранить
        </Button>
      </div>
    </div>
  );
};
