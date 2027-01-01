import { z } from "zod";
import { ApplicationStatus } from "../../../shared/api/enum/application-status.enum";

const id = z.number().int().positive();
const application = z.object({
  id,
  course: z.object({ id }),
  user: z.object({ id }),
  status: z.enum(ApplicationStatus),
});

const courseStatus = z.object({
  id,
  is_enrolled: z.boolean(),
  application_status: z.enum(ApplicationStatus).nullable(),
});

export function readApplicationStatus(response: unknown, courseId: number) {
  const current = courseStatus.safeParse(response);
  if (!current.success || current.data.id !== courseId) return;
  if (current.data.is_enrolled) return ApplicationStatus.APPROVED;
  const status = current.data.application_status;
  // Cancellation deletes the application. Unenrollment keeps its approval
  // in history, but neither state prevents a new application.
  if (status === null || status === ApplicationStatus.APPROVED)
    return "available" as const;
  return status;
}

export function matchesApplication(
  response: unknown,
  expected: {
    id?: number;
    courseId: number;
    userId: number;
    status: ApplicationStatus;
  },
) {
  const result = application.safeParse(response);
  return (
    result.success &&
    (expected.id === undefined || result.data.id === expected.id) &&
    result.data.course.id === expected.courseId &&
    result.data.user.id === expected.userId &&
    result.data.status === expected.status
  );
}
