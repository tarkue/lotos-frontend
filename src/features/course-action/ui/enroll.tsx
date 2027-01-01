"use client";
import {
  type CourseProps,
  matchesApplication,
  readApplicationStatus,
} from "@/src/entity/course";
import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { ApplicationStatus } from "@/src/shared/api/enum/application-status.enum";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import { toast } from "@/src/shared/ui/toast";
import { useRef, useState } from "react";

export const Enroll: React.FC<CourseProps> = ({ course }) => {
  const { isAuthenticated, role, user } = useAuth();
  if (
    (role !== undefined && role !== RoleType.STUDENT) ||
    course.is_enrolled
  )
    return null;
  return (
    <Enrollment
      key={user?.id + ":" + course.id}
      course={course}
      userId={
        isAuthenticated && role === RoleType.STUDENT ? user?.id : undefined
      }
    />
  );
};

type State =
  | ReturnType<typeof readApplicationStatus>
  | "posting"
  | "checking"
  | "unknown";

function Enrollment({ course, userId }: CourseProps & { userId?: number }) {
  const router = useRouter();
  const [state, setState] = useState<State>();
  const inFlight = useRef(false);
  const status = state ?? readApplicationStatus(course, course.id);
  const checking = status === "checking";
  const pending = status === ApplicationStatus.PENDING;
  const uncertain =
    status === "unknown" || (userId !== undefined && status === undefined);
  const canApply =
    status === "available" || status === ApplicationStatus.REJECTED;

  // router.refresh() has no success result. Only a verified read may unlock
  // another application, even if the old and new course both say rejected.
  async function readStatus() {
    setState("checking");
    try {
      const response = await api.student.getCoursePublicInfo(course.id);
      const current = readApplicationStatus(response, course.id);
      if (current === undefined) throw new Error();
      setState(current);
      if (current === ApplicationStatus.APPROVED) router.refresh();
      if (current === ApplicationStatus.REJECTED)
        toast({
          title: "Заявка отклонена. Можно подать новую.",
          variant: "warning",
        });
      return current;
    } catch (error) {
      setState("unknown");
      toast({
        title: "Не удалось проверить статус заявки.",
        description: getApiErrorMessage(error, "Повторите проверку."),
        variant: "warning",
      });
    }
  }

  async function act(submit: boolean) {
    if (!userId || inFlight.current || (submit && !canApply)) return;
    inFlight.current = true;
    try {
      if (!submit) {
        await readStatus();
        return;
      }
      setState("posting");
      const response = await api.student.applyForCourse(course.id);
      const confirmed = matchesApplication(response, {
        courseId: course.id,
        userId,
        status: ApplicationStatus.PENDING,
      });
      if (!confirmed) {
        toast({
          title: "Сервер не подтвердил отправку заявки. Проверяем её статус.",
          variant: "warning",
        });
      }
      const current = await readStatus();
      if (confirmed && current === ApplicationStatus.PENDING)
        toast({
          title: "Заявка отправлена",
          description: "Ожидайте подтверждение от учителя",
          variant: "success",
        });
    } catch (error) {
      // The server may have committed the POST before the connection failed.
      // Reconcile by reading only. An unsuccessful read keeps the retry read-only.
      if (isAxiosError(error) && !error.response) {
        toast({
          title: "Ответ на заявку не получен. Проверяем статус.",
          variant: "warning",
        });
        await readStatus();
        return;
      }
      const detail =
        isAxiosError(error) && error.response?.status === 400
          ? error.response.data?.detail
          : undefined;
      if (detail === "You already have a pending application for this course") {
        if ((await readStatus()) === ApplicationStatus.PENDING)
          toast({ title: "Заявка уже отправлена.", variant: "warning" });
      } else if (detail === "You are already enrolled in this course") {
        setState(ApplicationStatus.APPROVED);
        toast({ title: "Вы уже зачислены на курс.", variant: "warning" });
        router.refresh();
      } else {
        setState(undefined);
        toast({
          title: getApiErrorMessage(error, "Не удалось отправить заявку."),
          variant: "warning",
        });
      }
    } finally {
      inFlight.current = false;
    }
  }

  if (state === ApplicationStatus.APPROVED) return null;
  return (
    <>
      <Button
        variant="primary"
        onClick={() => act(true)}
        loading={state === "posting"}
        disabled={!userId || !canApply}
        className="md:w-min w-full"
      >
        {uncertain
          ? "Статус неизвестен"
          : checking
            ? "Проверяем статус"
            : pending
              ? "Заявка отправлена"
              : "Записаться"}
      </Button>
      {(pending || uncertain) && (
        <Button
          variant="secondary"
          disabled={!userId}
          onClick={() => act(false)}
        >
          {uncertain ? "Повторить проверку" : "Проверить статус"}
        </Button>
      )}
    </>
  );
}
