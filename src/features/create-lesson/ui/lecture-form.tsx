"use client";
import { ModuleProps } from "@/src/entity/module";
import { api } from "@/src/shared/api";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { ModalSaveButton, useModalDraft } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { RichEditor } from "@/src/shared/ui/rich-editor";

interface LectureFormProps extends ModuleProps {
  lessonTitle: string;
}

export const LectureForm: React.FC<LectureFormProps> = ({
  module,
  lessonTitle,
}) => {
  const router = useRouter();
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [textContent, setTextContent] = useState<string>("");

  const closeSaved = useModalDraft(Boolean(lessonTitle || textContent), saving);

  const handleSave = async () => {
    if (pending.current || !textContent.trim()) return;
    pending.current = true;
    setSaving(true);
    setError("");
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
    } catch {
      pending.current = false;
      setSaving(false);
      setError(
        "Не удалось создать урок. Проверьте соединение и попробуйте ещё раз.",
      );
      return;
    }
    closeSaved();
    toast({
      title: "Успешно",
      description: "Лекция создана",
      variant: "success",
    });
    router.refresh();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        inert={saving}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6"
      >
        <RichEditor
          label="Содержимое лекции"
          value={textContent}
          onChange={setTextContent}
          rows={9}
        />
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-base-border bg-base px-4 py-3 sm:px-6">
        {error && (
          <p role="alert" className="mr-auto text-sm text-red">
            {error}
          </p>
        )}
        {saving && (
          <p role="status" className="mr-auto text-sm">
            Сохраняем урок…
          </p>
        )}
        <ModalSaveButton
          loading={saving}
          variant="primary"
          onClick={handleSave}
          disabled={!textContent.trim()}
          className="w-min"
        />
      </footer>
    </div>
  );
};
