"use client";
import { Material } from "@/src/entity/material";
import { api } from "@/src/shared/api";

import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { Input } from "@/src/shared/ui/input";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import {
  LessonUpload,
  addAttachment,
  type Attachment,
} from "@/src/entity/files/ui/teacher-upload";
import { toast } from "@/src/shared/ui/toast";
import { Typography } from "@/src/shared/ui/typography";
import { useState } from "react";
import { EditTestForm } from "./edit-test-form";

interface EditPresentationFormProps {
  material: Material;
  courseId: number;
  moduleId: number;
}

export const EditPresentationForm: React.FC<EditPresentationFormProps> = ({
  material,
  courseId,
  moduleId,
}) => {
  const { clear, addModal } = useModals();
  const [title, setTitle] = useState<string>(material.title || "");
  const [existingFiles, setExistingFiles] = useState(
    material.files?.map((f) => ({
      id: f.file_id,
      name: f.file.original_filename,
      isExisting: true,
    })) || [],
  );
  const [newFiles, setNewFiles] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [saving, setSaving] = useState(false);
  useModalDraft(
    isUploading ||
      saving ||
      title !== (material.title || "") ||
      existingFiles.length !== (material.files?.length ?? 0) ||
      newFiles.length > 0,
  );

  const handleEditTest = () => {
    addModal({
      title: "Редактировать тест",
      fullScreen: true,
      fields: (
        <EditTestForm
          material={material}
          courseId={courseId}
          moduleId={moduleId}
        />
      ),
    });
  };

  const removeExistingFile = (id: number) =>
    setExistingFiles((prev) => prev.filter((file) => file.id !== id));

  const removeNewFile = (id: number) => {
    setNewFiles((prev) => prev.filter((file) => file.id !== id));
  };

  const handleSave = async () => {
    if (saving || isUploading) return;
    if (!title.trim()) {
      toast({
        title: "Ошибка",
        description: "Необходимо ввести название урока",
        variant: "warning",
      });
      return;
    }

    if (existingFiles.length === 0 && newFiles.length === 0) {
      toast({
        title: "Ошибка",
        description: "Необходимо загрузить хотя бы одну презентацию",
        variant: "warning",
      });
      return;
    }

    setSaving(true);
    try {
      await api.teacher.updateMaterial(courseId, moduleId, material.id, {
        title,
      });

      if (newFiles.length > 0) {
        const fileIds = newFiles.map((file) => file.id);
        await api.teacher.attachFiles(courseId, moduleId, material.id, fileIds);
      }

      const retained = new Set([
        ...existingFiles.map((f) => f.id),
        ...newFiles.map((f) => f.id),
      ]);
      for (const original of material.files ?? []) {
        if (!retained.has(original.file_id))
          await api.teacher.detachFile(
            courseId,
            moduleId,
            material.id,
            original.file_id,
          );
      }
      clear();
      toast({
        title: "Успешно",
        description: "Презентация обновлена",
        variant: "success",
      });

      window.location.reload();
    } catch {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить урок",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const allFiles = [
    ...existingFiles.map((f) => ({ ...f, isExisting: true })),
    ...newFiles.map((f) => ({ ...f, isExisting: false })),
  ];

  return (
    <div inert={saving} className="flex flex-col gap-4 w-full">
      <Input
        placeholder="Название урока"
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
      />

      <div className="flex flex-col gap-2">
        <span className="text-base font-medium">
          Список загруженных материалов:
        </span>
        {allFiles.length > 0 && (
          <div className="flex flex-col gap-2">
            {allFiles.map((file, index) => (
              <div
                key={file.id}
                className="flex items-center justify-between p-2 bg-base-100 rounded"
              >
                <Typography.Caption className="min-w-0 break-all text-sm text-black">
                  {index + 1}. {file.name}
                </Typography.Caption>
                <Button
                  type="button"
                  variant="ghost"
                  size="none"
                  className="size-11 shrink-0 rounded-lg hover:bg-base-sunken"
                  aria-label={`Удалить ${file.name}`}
                  onClick={() =>
                    file.isExisting
                      ? removeExistingFile(file.id)
                      : removeNewFile(file.id)
                  }
                >
                  <Icon glyph="close" size="24" color="black" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <LessonUpload
        onBusy={setIsUploading}
        onAdd={(item) =>
          !existingFiles.some((f) => f.id === item.id) &&
          setNewFiles((prev) => addAttachment(prev, item))
        }
      />

      {material.has_tests && (
        <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
          <Icon glyph="test" color="dark-gray" size="20" />
          <span className="text-sm text-gray-700">
            Тест привязан к этому материалу
          </span>
        </div>
      )}

      <div className="flex justify-end w-full gap-2 flex-wrap">
        {material.has_tests && (
          <Button variant="ghost" onClick={handleEditTest} className="w-min">
            Редактировать тест
          </Button>
        )}
        <ModalSaveButton
          variant="primary"
          loading={saving}
          onClick={handleSave}
          disabled={isUploading || allFiles.length === 0}
          className="w-min"
        />
      </div>
    </div>
  );
};
