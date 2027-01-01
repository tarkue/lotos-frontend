import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, userEvent, within, spyOn } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AuthProvider } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { SidebarProvider } from "@/src/shared/ui/sidebar";
import { api } from "@/src/shared/api";
import { Container } from "@/src/shared/ui/container";
import { GradeFields, JournalContext, Workspace } from "@/src/pages/journal";

const students = ["Ирина Ли", "Ирина Ли", "Александр Константинопольский"].map(
  (student_name, i) => ({ student_name, student_id: i + 9, is_enrolled: true }),
);
const lessons = [
  {
    id: 1,
    topic: "Океаны Земли",
    starts_at: "2026-12-22T10:00:00Z",
    timezone: "Asia/Yekaterinburg",
  },
];
function mockJournal() {
  // The journal reads these parameters on mount, including when Storybook reuses its iframe.
  function clearJournalView() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("section") && !url.searchParams.has("date"))
      return;
    url.searchParams.delete("section");
    url.searchParams.delete("date");
    window.history.replaceState(window.history.state, "", url);
  }
  clearJournalView();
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
  let roster = students.map((s, i) => ({ ...s, status: i ? "late" : null }));
  const grades = [
    {
      id: 1,
      student_id: 10,
      session_id: 1,
      value: 85,
      comment: "Контурная карта",
    },
  ];
  const course = spyOn(api.teacher, "getCourse").mockResolvedValue({
    title: "География",
  } as Awaited<ReturnType<typeof api.teacher.getCourse>>);
  const journal = spyOn(api, "request").mockImplementation(
    async ({ url, method, data }) => {
      const { pathname, searchParams } = new URL(
        url!,
        "https://example.invalid",
      );
      const path = pathname.split("/journal/")[1];
      if (method === "PUT" && path === "sessions/1/attendance") {
        roster = roster.map((s) => ({
          ...s,
          ...data.entries.find(
            (entry: { student_id: number }) =>
              entry.student_id === s.student_id,
          ),
        }));
        return {};
      }
      if (method === "POST" && path === "grades") {
        const grade = { ...data, id: grades.length + 1 };
        grades.unshift(grade);
        return grade;
      }
      if (method !== "GET" || path === "export")
        throw new Error("Действие недоступно в демонстрации");
      const from = searchParams.get("starts_from"),
        before = searchParams.get("starts_before");
      const items =
        path === "sessions"
          ? lessons.filter(
              (l) =>
                !from ||
                !before ||
                (Date.parse(l.starts_at) >= Date.parse(from) &&
                  Date.parse(l.starts_at) < Date.parse(before)),
            )
          : path === "students"
            ? students
            : path === "grades"
              ? grades
              : path === "sessions/1/attendance"
                ? roster
                : [];
      return { items, page: 1, total: items.length, total_pages: 1 };
    },
  );
  return () => {
    journal.mockRestore();
    course.mockRestore();
    profile.mockRestore();
    session.mockRestore();
    cookies.mockRestore();
    clearJournalView();
  };
}
function Preview() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <SidebarProvider>
          <JournalContext.Provider
            value={{ course: 814, user: 1, deny: () => {} }}
          >
            <Container className="flex-col gap-3 py-3 md:py-9 text-black">
              <Workspace />
            </Container>
          </JournalContext.Provider>
        </SidebarProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
export default {
  title: "Journal/Workspace",
  parameters: {
    layout: "fullscreen",
    nextjs: { navigation: { pathname: "/catalog/journal/814" } },
  },
} satisfies Meta;
export const Prototype: StoryObj = {
  beforeEach: mockJournal,
  render: () => <Preview />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: /Посещаемость ·/ }),
    );
    await expect(
      await canvas.findByRole("button", { name: /Отметить оставшихся \(1\)/ }),
    ).toBeVisible();
  },
};
export const Grades: StoryObj = {
  beforeEach: mockJournal,
  render: () => <Preview />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const grades = await canvas.findByRole("button", { name: "Оценки" });
    await userEvent.click(grades);
    await expect(grades).toHaveAttribute("aria-pressed", "true");
    await expect(await canvas.findByRole("table")).toBeVisible();
  },
};
export const GradeChoice: StoryObj = {
  render: () => (
    <div className="max-w-md rounded-2xl bg-base p-4 space-y-4">
      <h2 className="text-lg font-semibold">Новая оценка</h2>
      <GradeFields students={students} lessons={lessons} />
    </div>
  ),
};
