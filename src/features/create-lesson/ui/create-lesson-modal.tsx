"use client";
import { ModuleProps } from "@/src/entity/module";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { useModalDraft, useModals } from "@/src/shared/ui/modal";
import { RadioField, RadioGroup } from "@/src/shared/ui/radio";
import { useState } from "react";
import { LectureForm } from "./lecture-form";
import { FileLessonForm } from "./file-lesson-form";
import { AddTestForm } from "./test-form";

import { HomeworkForm } from "./homework-form";

type LessonType =
  | MaterialType.VIDEO
  | MaterialType.TEXT
  | MaterialType.PRESENTATION
  | "test"
  | "homework"
  | null;

export const CreateLessonModal: React.FC<ModuleProps> = ({ module }) => {
  const { addModal, clear } = useModals();
  const [title, setTitle] = useState<string>("");
  const [lessonType, setLessonType] = useState<LessonType>(null);

  useModalDraft(Boolean(title || lessonType));

  const handleNext = () => {
    if (!title.trim() && lessonType !== "test") {
      return;
    }

    if (!lessonType) {
      return;
    }

    clear();

    if (lessonType === MaterialType.VIDEO) {
      addModal({
        title: "Создать видеоурок",
        maxWidth: "700px",
        fields: <FileLessonForm video module={module} lessonTitle={title} />,
      });
    } else if (lessonType === MaterialType.TEXT) {
      addModal({
        title: "Создать текстовый материал",
        fullScreen: true,
        scrollContent: false,
        fields: <LectureForm module={module} lessonTitle={title} />,
      });
    } else if (lessonType === MaterialType.PRESENTATION) {
      addModal({
        title: "Создать урок-презентацию",
        maxWidth: "700px",
        fields: <FileLessonForm module={module} lessonTitle={title} />,
      });
    } else if (lessonType === "test") {
      addModal({
        title: "Создать тест",
        fullScreen: true,
        fields: <AddTestForm module={module} />,
      });
    } else if (lessonType === "homework") {
      addModal({
        title: "Создать домашнее задание",
        maxWidth: "700px",
        fields: <HomeworkForm module={module} lessonTitle={title} />,
      });
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      {lessonType !== "test" && (
        <Input
          placeholder="Название урока"
          value={title}
          onChange={(e) => setTitle(e.currentTarget.value)}
        />
      )}
      <div className="flex flex-col gap-2">
        <span className="text-base font-medium">Выберите тип урока:</span>
        <RadioGroup className="any-pointer-coarse:[&>label]:min-h-11">
          <RadioField
            name="lessonType"
            value={MaterialType.TEXT}
            checked={lessonType === MaterialType.TEXT}
            onChange={(e) => setLessonType(e.target.value as MaterialType.TEXT)}
            field="Текстовый материал"
          />
          <RadioField
            name="lessonType"
            value={MaterialType.PRESENTATION}
            checked={lessonType === MaterialType.PRESENTATION}
            onChange={(e) =>
              setLessonType(e.target.value as MaterialType.PRESENTATION)
            }
            field="Презентация"
          />
          <RadioField
            name="lessonType"
            value={MaterialType.VIDEO}
            checked={lessonType === MaterialType.VIDEO}
            onChange={(e) =>
              setLessonType(e.target.value as MaterialType.VIDEO)
            }
            field="Видеоурок"
          />
          <RadioField
            name="lessonType"
            value={"test"}
            checked={lessonType === "test"}
            onChange={(e) => setLessonType(e.target.value as "test")}
            field="Тест"
          />
          <RadioField
            name="lessonType"
            value={"homework"}
            checked={lessonType === "homework"}
            onChange={(e) => setLessonType(e.target.value as "homework")}
            field="Домашнее задание"
          />
        </RadioGroup>
      </div>
      <div className="flex justify-end w-full">
        <Button
          variant="primary"
          onClick={handleNext}
          disabled={(!title.trim() && lessonType !== "test") || !lessonType}
          className="w-min"
        >
          Далее
        </Button>
      </div>
    </div>
  );
};
