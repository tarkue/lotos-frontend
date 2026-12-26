"use client";
import { ModuleProps } from "@/src/entity/module";
import { api } from "@/src/shared/api";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { ModalSaveButton, useModalDraft, useModals } from "@/src/shared/ui/modal";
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6">
        <RichEditor
          label="Содержимое лекции"
          value={textContent}
          onChange={setTextContent}
          rows={9}
        />
      </div>

      <footer className="flex shrink-0 justify-end border-t border-base-border bg-base px-4 py-3 sm:px-6">
        <ModalSaveButton
          variant="primary"
          onClick={handleSave}
          disabled={!textContent.trim()}
          className="w-min"
        />
      </footer>
    </div>
  );
};
