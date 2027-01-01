import { z } from "zod";
import { ApplicationStatus } from "../../../shared/api/enum/application-status.enum";

const id = z.number().int().positive();
const application = z.object({
  id,
  course: z.object({ id }),
  user: z.object({ id }),
  status: z.enum(ApplicationStatus),
});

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

// Once the server reports pending, its subsequent decision must take precedence.
export function pendingAfterRefresh(
  sent: number | undefined,
  courseId: number,
  status?: ApplicationStatus | null,
) {
  return sent === courseId && status !== ApplicationStatus.PENDING
    ? sent
    : undefined;
}
