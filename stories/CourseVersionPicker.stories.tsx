import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { expect, spyOn, userEvent, within } from "storybook/test";
import { CourseVersionPicker } from "@/src/features/course-version-picker";
import Versions, {
  type Content,
  type Version,
} from "@/src/pages/course/versions";
import { api } from "@/src/shared/api";
import { AuthProvider } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { SidebarProvider } from "@/src/shared/ui/sidebar";

const archive: Content = {
  title: "История архитектуры",
  modules: [
    {
      position: 1,
      title: "Античность",
      materials: [
        {
          type: "text",
          position: 1,
          title: "Греческий храм",
          text_content: "Сравните дорический, ионический и коринфский ордера.",
          homework: [
            {
              description: "Нарисуйте капитель.",
              deadline: "2027-01-15T12:30:00Z",
            },
          ],
          tests: [
            {
              title: "Ордер",
              status: "published",
              questions: [
                {
                  text: "У какого ордера есть волюты?",
                  options: [
                    { content: "Ионический", is_correct: true },
                    { content: "Дорический", is_correct: false },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
const edition: Version = {
  id: 15,
  number: 2,
  message: "Добавлен раздел об античности",
  created_at: "2027-01-01T09:00:00Z",
  restored_from: null,
};
type State = "ready" | "loading" | "error" | "empty";
function mockVersions(
  role: RoleType,
  state: State = "ready",
  target = "versions",
) {
  return () => {
    const cookies = spyOn(document, "cookie", "set").mockImplementation(
      () => {},
    );
    const session = spyOn(api, "isAuthenticated").mockReturnValue(true);
    const profile = spyOn(api.users, "getMyProfile").mockResolvedValue({
      id: 1,
      email: "demo@example.test",
      first_name: "Анна",
      last_name: "Лотова",
      created_at: edition.created_at,
      role_id: role,
    });
    const versions = state === "empty" ? [] : [edition];
    let revision = 4;
    const request = spyOn(api, "request").mockImplementation(
      async ({ url, data }) => {
        if (url === "/courses/819/" + target) {
          if (state === "loading") return new Promise<never>(() => {});
          if (state === "error") throw new Error("Сервис временно недоступен.");
        }
        if (url === "/courses/819/versions") return [...versions];
        if (url === "/courses/819/draft")
          return { course_id: 819, revision, content: archive };
        if (
          (url === "/courses/819/versions/publish" ||
            url === "/courses/819/versions/15/restore") &&
          role === RoleType.ADMIN
        ) {
          const next = { ...edition, id: 16, number: 3, message: data.message };
          versions.unshift(next);
          revision++;
          return next;
        }
        if (versions.some((v) => url === "/courses/819/versions/" + v.id))
          return archive;
        throw new Error("Запрос вне сценария");
      },
    );
    return () => {
      request.mockRestore();
      profile.mockRestore();
      session.mockRestore();
      cookies.mockRestore();
    };
  };
}

function Demo({
  snapshot = false,
  lesson = false,
  draft = false,
}: {
  snapshot?: boolean;
  lesson?: boolean;
  draft?: boolean;
}) {
  const [client] = useState(() => new QueryClient());
  // Keep the Next navigation context in sync with the simulated router.
  const [params, navigateTo] = useState(
    () =>
      new URLSearchParams(
        draft ? "version=draft" : snapshot ? "version=15" : "",
      ),
  );
  const version = params.get("version");
  useEffect(() => {
    const router = getRouter();
    const navigate = (href: string) =>
      navigateTo(new URL(href, "https://example.test").searchParams);
    router.push.mockImplementation(navigate);
    router.replace.mockImplementation(navigate);
    return () => {
      router.push.mockReset();
      router.replace.mockReset();
    };
  }, []);
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <SearchParamsContext.Provider value={params}>
          <SidebarProvider>
            {version ? (
              <Versions
                course={819}
                version={version}
                path={lesson ? ["p1", "p1"] : []}
              />
            ) : (
              <div className="w-full max-w-[284px] bg-base p-3">
                <CourseVersionPicker courseId={819} />
              </div>
            )}
          </SidebarProvider>
        </SearchParamsContext.Provider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const meta = {
  id: "course-version-picker",
  title: "Паттерны/Версии курса/Переключатель и снимок",
  parameters: {
    layout: "fullscreen",
    nextjs: { navigation: { pathname: "/catalog/courses/819" } },
  },
  render: () => <Demo />,
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
const picker = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const canvas = within(canvasElement);
  const field = await canvas.findByRole("combobox", { name: "Версия курса" });
  field.focus();
  await userEvent.keyboard("{ArrowDown}");
};
export const Administrator: Story = {
  name: "Администратор",
  beforeEach: mockVersions(RoleType.ADMIN),
  play: picker,
};
export const SwitchVersion: Story = {
  name: "Выбор версии из меню и подтверждение восстановления",
  beforeEach: mockVersions(RoleType.ADMIN),
  play: async (ctx) => {
    await picker(ctx);
    const body = within(ctx.canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("option", { name: /Версия 2/ }),
    );
    await expect(await body.findByText("Греческий храм")).toBeVisible();
    const sidebar = within(await body.findByRole("complementary"));
    await expect(
      await sidebar.findByText("Версия 2", { exact: true }),
    ).toBeVisible();
    await expect(
      sidebar.queryByText("Текущий курс", { exact: true }),
    ).toBeNull();
    await userEvent.click(
      await body.findByRole("button", { name: "Восстановить версию 2" }),
    );
    await expect(await body.findByRole("dialog")).toHaveAccessibleDescription(
      /ревизия 4/,
    );
  },
};
export const Teacher: Story = {
  name: "Преподаватель",
  beforeEach: mockVersions(RoleType.TEACHER),
  play: async (ctx) => {
    await picker(ctx);
    const body = within(ctx.canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole("option", { name: /Версия 2/ }),
    ).toBeVisible();
    await expect(
      body.queryByRole("option", { name: /Создать версию/ }),
    ).toBeNull();
  },
};
export const PickerLoading: Story = {
  name: "Загрузка списка",
  beforeEach: mockVersions(RoleType.ADMIN, "loading"),
  play: picker,
};
export const PickerError: Story = {
  name: "Ошибка списка",
  beforeEach: mockVersions(RoleType.ADMIN, "error"),
  play: async (ctx) => {
    await picker(ctx);
    await within(ctx.canvasElement).findByRole("button", {
      name: "Повторить загрузку версий",
    });
    await userEvent.keyboard("{Escape}");
  },
};
export const Empty: Story = {
  name: "Без публикаций",
  beforeEach: mockVersions(RoleType.TEACHER, "empty"),
  play: picker,
};
export const Create: Story = {
  name: "Создание из меню",
  beforeEach: mockVersions(RoleType.ADMIN),
  play: async (ctx) => {
    await picker(ctx);
    const body = within(ctx.canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("option", { name: /Создать версию/ }),
    );
    await expect(await body.findByRole("dialog")).toBeVisible();
  },
};
const snapshot = {
  render: () => <Demo snapshot />,
};
export const Snapshot: Story = {
  ...snapshot,
  name: "Снимок преподавателя",
  beforeEach: mockVersions(RoleType.TEACHER),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("link", { name: "Греческий храм" }),
    ).toHaveAttribute("href", "/catalog/courses/819/p1/p1?version=15");
  },
};
export const DraftLesson: Story = {
  name: "Урок черновика",
  render: () => <Demo draft lesson />,
  beforeEach: mockVersions(RoleType.TEACHER),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Изменить материал" }),
    );
    await expect(await canvas.findByLabelText("Текст материала")).toBeVisible();
    await expect(canvas.queryByLabelText("Название курса")).toBeNull();
  },
};
export const ArchiveLesson: Story = {
  name: "Урок из архива",
  render: () => <Demo snapshot lesson />,
  beforeEach: mockVersions(RoleType.TEACHER),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Ордер · Опубликован")).toBeVisible();
  },
};
export const SnapshotLoading: Story = {
  ...snapshot,
  name: "Загрузка снимка",
  beforeEach: mockVersions(RoleType.ADMIN, "loading", "versions/15"),
};
export const SnapshotError: Story = {
  ...snapshot,
  name: "Ошибка снимка",
  beforeEach: mockVersions(RoleType.ADMIN, "error", "versions/15"),
};
export const Student: Story = {
  ...snapshot,
  name: "Ученик без доступа",
  beforeEach: mockVersions(RoleType.STUDENT),
};
