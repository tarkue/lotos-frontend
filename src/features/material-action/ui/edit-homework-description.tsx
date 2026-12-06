"use client";

import { useState } from "react";
import { api } from "@/src/shared/api";
import type { HomeworkResponseDTO } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { LumiEditor } from "@/src/shared/ui/rich-editor/lumi-editor";
import { RichEditor } from "@/src/shared/ui/rich-editor";
import { useModalDraft, useModals } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useRouter } from "next/navigation";

export function EditHomeworkDescription({
  homework,
}: {
  homework: HomeworkResponseDTO;
}) {
  const [description, setDescription] = useState(homework.description);
  const [h5p, setH5p] = useState(homework.h5p_activity ?? undefined);
  const [saving, setSaving] = useState(false);

  useModalDraft(description !== homework.description ||
    h5p?.id !== homework.h5p_activity?.id ||
    h5p?.title !== homework.h5p_activity?.title);
  const { clear } = useModals();
  const router = useRouter();
  async function save() {
    setSaving(true);
    try {
      await api.teacher.updateHomeworkDescription(homework, description, h5p);
      clear();
      router.refresh();
    } catch {
      toast({ title: "Не удалось сохранить описание", variant: "error" });
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="min-w-0 space-y-3">
      <div>
        <p className="px-1 font-medium text-dark-gray">Тип домашнего задания</p>
        <p>{h5p ? "H5P" : "Обычный"}</p>
      </div>
      <RichEditor
        label="Описание задания"
        value={description}
        onChange={setDescription}
        maxLength={5000}
        showExistingH5p={!h5p}
        h5pCourseId={homework.course_id}
      />
      {h5p && (
        <section
          aria-label="Упражнение H5P"
          className="min-w-0 space-y-2"
        >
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
      <Button disabled={saving || (!h5p && !description.trim())} onClick={save}>
        Сохранить
      </Button>
    </div>
  );
}
