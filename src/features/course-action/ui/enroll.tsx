"use client";
import { type CourseProps, matchesApplication } from "@/src/entity/course";
import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { ApplicationStatus } from "@/src/shared/api/enum/application-status.enum";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import { toast } from "@/src/shared/ui/toast";
import { useState, useTransition } from "react";

export const Enroll: React.FC<CourseProps> = ({ course }) => {
  const { isAuthenticated, role, user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  // A fast rejection can leave the status identical before and after refresh.
  // Only bridge the transition, then let the freshly rendered course decide.
  const [refreshingApplication, refreshApplication] = useTransition();
  const [enrolledId, setEnrolledId] = useState<number>();
  const isRequested =
    course.is_enrolled ||
    course.application_status === ApplicationStatus.PENDING ||
    refreshingApplication;
  const handle = async () => {
    if (!user || busy || isRequested || role !== RoleType.STUDENT) return;
    setBusy(true);
    let pending = false;
    try {
      const response = await api.student.applyForCourse(course.id);
      if (
        !matchesApplication(response, {
          courseId: course.id,
          userId: user.id,
          status: ApplicationStatus.PENDING,
        })
      ) {
        toast({
          title: "Сервер не подтвердил отправку заявки. Проверьте её статус.",
          variant: "warning",
        });
        return;
      }
      pending = true;
      toast({
        title: "Заявка отправлена",
        description: "Ожидайте подтверждение от учителя",
        variant: "success",
      });
    } catch (error) {
      const detail =
        isAxiosError(error) && error.response?.status === 400
          ? error.response.data?.detail
          : undefined;
      pending =
        detail === "You already have a pending application for this course";
      const enrolled = detail === "You are already enrolled in this course";
      if (enrolled) setEnrolledId(course.id);
      toast({
        title: pending
          ? "Заявка уже отправлена."
          : enrolled
            ? "Вы уже зачислены на курс."
            : getApiErrorMessage(error, "Не удалось отправить заявку."),
        variant: "warning",
      });
    } finally {
      setBusy(false);
      if (pending) refreshApplication(() => router.refresh());
      else router.refresh();
    }
  };

  if (
    enrolledId === course.id ||
    (role !== undefined && role !== RoleType.STUDENT) ||
    course.is_enrolled ||
    (course.is_enrolled === undefined &&
      course.application_status === ApplicationStatus.APPROVED)
  ) {
    return <></>;
  }

  return (
    <Button
      variant="primary"
      onClick={handle}
      loading={busy}
      disabled={!isAuthenticated || role !== RoleType.STUDENT || isRequested}
      className="md:w-min w-full"
    >
      {isRequested ? "Заявка отправлена" : "Записаться"}
    </Button>
  );
};
