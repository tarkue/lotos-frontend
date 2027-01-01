import { spyOn } from "storybook/test";
import { api } from "@/src/shared/api";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";

export function mockTeacherSession() {
  // Keep the demo teacher out of the browser's real session.
  const writeCookie = Object.getOwnPropertyDescriptor(
    Document.prototype,
    "cookie",
  )!.set!;
  const cookies = spyOn(document, "cookie", "set").mockImplementation(
    (value: string) => {
      if (!value.startsWith("role=")) writeCookie.call(document, value);
    },
  );
  const session = spyOn(api, "isAuthenticated").mockReturnValue(true);
  const profile = spyOn(api.users, "getMyProfile").mockResolvedValue({
    id: 1,
    email: "teacher@example.com",
    first_name: "Анна",
    last_name: "Иванова",
    created_at: "2026-01-01T00:00:00Z",
    role_id: RoleType.TEACHER,
  });
  return () => {
    profile.mockRestore();
    session.mockRestore();
    cookies.mockRestore();
  };
}
