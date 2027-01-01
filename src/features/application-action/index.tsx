"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { toast } from "@/src/shared/ui/toast";

export function ApplicationAction({ id }: { id: number }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const busy = saving || refreshing;
  async function decide(approve: boolean) {
    if (busy) return;
    setSaving(true);
    try {
      if (approve) await api.teacher.approveApplication(id);
      else await api.teacher.rejectApplication(id);
      toast({
        title: approve ? "Заявка принята" : "Заявка отклонена",
        variant: "success",
      });
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const detail = response?.data?.detail;
      let title = getApiErrorMessage(
        error,
        approve ? "Не удалось принять заявку." : "Не удалось отклонить заявку.",
      );
      if (response?.status === 404) title = "Заявка не найдена.";
      if (response?.status === 400) {
        if (detail === "Student is already enrolled in this course")
          title = "Студент уже зачислен на курс.";
        if (
          typeof detail === "string" &&
          detail.startsWith("Application status is already")
        )
          title = "Заявка уже обработана.";
      }
      toast({ title, variant: "warning" });
    } finally {
      // Even a stale decision can mean another teacher already enrolled the student.
      startTransition(() => router.refresh());
      setSaving(false);
    }
  }

  return (
    <div className="flex gap-2">
      <Button
        variant="ghost"
        aria-label="Принять заявку"
        disabled={busy}
        onClick={() => decide(true)}
      >
        <Icon glyph="add-user" color="black" />
      </Button>
      <Button
        variant="ghost"
        aria-label="Отклонить заявку"
        disabled={busy}
        onClick={() => decide(false)}
      >
        <Icon glyph="trash" color="black" />
      </Button>
    </div>
  );
}
