"use client";

import { useState } from "react";
import { api, getApiErrorMessage } from "@/src/shared/api";
import type { HomeworkResponseDTO } from "@/src/shared/api/exports";
import { LumiEditor } from "@/src/shared/ui/rich-editor/lumi-editor";
import { RichEditor } from "@/src/shared/ui/rich-editor";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import { Button } from "@/src/shared/ui/button";
import { useRouter } from "next/navigation";

export function useEditAssignment() {
  const { addModal } = useModals();
  return (homework: HomeworkResponseDTO) =>
    addModal({
      title: "Изменить описание ДЗ",
      maxWidth: "700px",
      fields: <EditHomeworkDescription homework={homework} />,
    });
}

export function EditAssignmentButton({
  homework,
}: {
  homework: HomeworkResponseDTO;
}) {
  const edit = useEditAssignment();
  return (
    <Button variant="secondary" type="button" onClick={() => edit(homework)}>
      Изменить описание
    </Button>
  );
}

export function EditHomeworkDescription({
  homework,
}: {
  homework: HomeworkResponseDTO;
}) {
  const [description, setDescription] = useState(homework.description);
  const [h5p, setH5p] = useState(homework.h5p_activity ?? undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useModalDraft(
    description !== homework.description ||
      h5p?.id !== homework.h5p_activity?.id ||
      h5p?.title !== homework.h5p_activity?.title,
    saving,
  );
  const { clear } = useModals();
  const router = useRouter();
  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await api.teacher.updateHomeworkDescription(homework, description, h5p);
      clear();
      router.refresh();
    } catch (error) {
      setError("Не удалось сохранить описание. " + getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="min-w-0 space-y-3">
      <div>
        <p className="px-1 font-medium text-dark-gray">Тип домашнего задания</p>
        <p>{homework.code_config ? "Код" : h5p ? "H5P" : "Обычный"}</p>
      </div>
      <div inert={saving} className="min-w-0 space-y-3">
        <RichEditor
          label="Описание задания"
          value={description}
          onChange={setDescription}
          maxLength={5000}
          showExistingH5p={!h5p}
          h5pCourseId={homework.course_id}
        />
        {h5p && (
          <section aria-label="Упражнение H5P" className="min-w-0 space-y-2">
            <p className="px-1 font-medium text-dark-gray">
              {h5p.title || "Упражнение H5P"}
            </p>
            <LumiEditor
              courseId={homework.course_id}
              contentId={h5p.id}
              onSaved={setH5p}
            />
          </section>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
      <ModalSaveButton
        loading={saving}
        disabled={!h5p && !description.trim()}
        onClick={save}
      />
    </div>
  );
}
