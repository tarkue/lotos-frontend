"use client";
import { useRef } from "react";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { Button } from "@/src/shared/ui/button";
import { useModals } from "@/src/shared/ui/modal";
import { MaterialActionProps } from "../models/material-action";
import { EditLectureForm } from "./edit-lecture-form";
import { EditPresentationForm } from "./edit-presentation-form";
import { EditVideoLessonForm } from "./edit-video-lesson-form";
import type { HomeworkResponseDTO } from "@/src/shared/api/exports";
import { EditHomeworkDescription } from "./edit-homework-description";
import { EditTestForm } from "./edit-test-form";
import { Icon } from "@/src/shared/ui/icon";

export const UpdateMaterial: React.FC<
  MaterialActionProps & { homework?: HomeworkResponseDTO }
> = ({ material, courseId, homework }) => {
  const editButton = useRef<HTMLButtonElement>(null);
  const { addModal } = useModals();

  function editDescription(assignment: HomeworkResponseDTO) {
    addModal({
      title: "Изменить описание ДЗ",
      maxWidth: "700px",
      fields: <EditHomeworkDescription homework={assignment} />,
    });
  }

  const editTest = !!material.tests?.length && !material.text_content;
  const handleEdit = () => {
    if (homework && !material.text_content && !material.has_tests) {
      editDescription(homework);
      return;
    }
    const moduleId = material.module?.id ?? material.module_id;
    if (!moduleId) return;
    const courseIdNum = Number.parseInt(courseId);

    // Сначала проверяем наличие теста — он может быть у материала любого типа
    if (editTest) {
      addModal({
        title: "Редактировать тест",
        fullScreen: true,
        scrollContent: false,
        fields: (
          <EditTestForm
            onSaved={() => editButton.current?.focus()}
            material={material}
            courseId={courseIdNum}
            moduleId={moduleId}
          />
        ),
      });
      return;
    }

    if (material.type === MaterialType.VIDEO) {
      addModal({
        title: "Изменить видеоурок",
        fields: (
          <EditVideoLessonForm
            material={material}
            courseId={courseIdNum}
            moduleId={moduleId}
          />
        ),
      });
    } else if (material.type === MaterialType.TEXT) {
      addModal({
        title: "Изменить лекцию",
        fullScreen: true,
        fields: (
          <EditLectureForm
            material={material}
            courseId={courseIdNum}
            moduleId={moduleId}
          />
        ),
      });
    } else if (material.type === MaterialType.PRESENTATION) {
      addModal({
        title: "Изменить презентацию",
        fields: (
          <EditPresentationForm
            material={material}
            courseId={courseIdNum}
            moduleId={moduleId}
          />
        ),
      });
    }
  };

  const media = [MaterialType.VIDEO, MaterialType.PRESENTATION].some(
    (type) => type === material.type,
  );
  return (
    <>
      {homework && (material.text_content || material.has_tests) && (
        <Button variant="ghost" onClick={() => editDescription(homework)}>
          Изменить описание ДЗ
        </Button>
      )}
      <Button
        ref={editButton}
        aria-label={editTest ? undefined : "Редактировать материал"}
        className={material.has_tests ? "min-h-11 min-w-11" : undefined}
        variant={editTest || media ? "secondary" : "ghost"}
        size={editTest || media ? "default" : "small"}
        onClick={handleEdit}
      >
        <Icon glyph="change" color="dark-gray" size="20" />
        {editTest ? "Редактировать тест" : media && "Редактировать"}
      </Button>
    </>
  );
};
