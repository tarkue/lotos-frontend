"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { matchesApplication } from "@/src/entity/course";
import { ApplicationStatus } from "@/src/shared/api/enum/application-status.enum";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { toast } from "@/src/shared/ui/toast";

export function ApplicationAction({
  id,
  courseId,
  userId,
}: {
  id: number;
  courseId: number;
  userId: number;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const busy = saving || refreshing;
  async function decide(approve: boolean) {
    if (busy) return;
    setSaving(true);
    try {
      const response = approve
        ? await api.teacher.approveApplication(id)
        : await api.teacher.rejectApplication(id);
      if (
        !matchesApplication(response, {
          id,
          courseId,
          userId,
          status: approve
            ? ApplicationStatus.APPROVED
            : ApplicationStatus.REJECTED,
        })
      ) {
        toast({
          title: "Сервер не подтвердил решение по заявке. Проверьте список.",
          variant: "warning",
        });
        return;
      }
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
