"use client";

import { useState } from "react";
import { api } from "@/src/shared/api";
import type { HomeworkResponseDTO } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { RichEditor } from "@/src/shared/ui/rich-editor";
import { useModals } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useRouter } from "next/navigation";

export function EditHomeworkDescription({
  homework,
}: {
  homework: HomeworkResponseDTO;
}) {
  const [description, setDescription] = useState(homework.description);
  const [saving, setSaving] = useState(false);
  const { clear } = useModals();
  const router = useRouter();
  async function save() {
    setSaving(true);
    try {
      await api.teacher.updateHomeworkDescription(homework, description);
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
      <RichEditor
        label="Описание задания"
        value={description}
        onChange={setDescription}
        maxLength={5000}
        allowH5p
        h5pCourseId={homework.course_id}
      />
      <Button disabled={saving || !description.trim()} onClick={save}>
        Сохранить
      </Button>
    </div>
  );
}
