"use client";
import { ModuleProps } from "@/src/entity/module";
import { api } from "@/src/shared/api";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";

import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import {
  LessonUpload,
  addAttachment,
  type Attachment,
} from "@/src/entity/files/ui/teacher-upload";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { Typography } from "@/src/shared/ui/typography";
import { useRef, useState } from "react";

interface FileLessonProps extends ModuleProps {
  lessonTitle: string;
}

export const FileLessonForm: React.FC<
  FileLessonProps & { video?: boolean }
> = ({ video = false, module, lessonTitle }) => {
  const { clear } = useModals();
  const [uploadedFiles, setUploadedFiles] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const createdId = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);
  useModalDraft(Boolean(isUploading || lessonTitle || uploadedFiles.length));

  const removeFile = (id: number) => {
    setUploadedFiles((prev) => prev.filter((file) => file.id !== id));
  };

  const handleSave = async () => {
    if (!uploadedFiles.length || saving || isUploading) return;
    setSaving(true);
    try {
      const position = (module.materials?.length || 0) + 1;

      if (createdId.current === null) {
        const material = await api.teacher.createMaterial(
          module.course_id,
          module.id,
          {
            type: video ? MaterialType.VIDEO : MaterialType.PRESENTATION,
            title: lessonTitle,
            position,
            content_url: "",
            text_content: "",
            transcript: "",
          },
        );

        createdId.current = material.id;
      }
      const fileIds = uploadedFiles.map((file) => file.id);
      await api.teacher.attachFiles(
        module.course_id,
        module.id,
        createdId.current,
        fileIds,
      );

      clear();
      toast({
        title: "Успешно",
        description: "Урок создан",
        variant: "success",
      });

      window.location.reload();
    } catch {
      toast({
        title: "Ошибка",
        description: createdId.current
          ? "Урок создан. Повторите сохранение, чтобы прикрепить файлы."
          : "Не удалось создать урок",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <fieldset disabled={saving} inert={saving} className="min-w-0 grid gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-base font-medium">
            Список загруженных материалов:
          </span>
          {uploadedFiles.length > 0 && (
            <div className="flex flex-col gap-2">
              {uploadedFiles.map((file, index) => (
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
                    onClick={() => removeFile(file.id)}
                  >
                    <Icon glyph="close" size="24" color="black" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {(!video || uploadedFiles.length === 0 || isUploading) && (
          <LessonUpload
            video={video}
            onBusy={setIsUploading}
            onAdd={(item) =>
              setUploadedFiles((prev) => addAttachment(prev, item))
            }
          />
        )}
      </fieldset>
      <div className="flex justify-end w-full">
        <ModalSaveButton
          variant="primary"
          loading={saving}
          onClick={handleSave}
          disabled={isUploading || uploadedFiles.length === 0}
          className="w-min"
        />
      </div>
    </div>
  );
};
