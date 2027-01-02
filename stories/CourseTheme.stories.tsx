import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { expect, spyOn, userEvent, within } from "storybook/test";
import { api } from "@/src/shared/api";
import { ModalProvider } from "@/src/shared/ui/modal";
import { ThemePreview, ThemeWorkspace } from "@/src/features/course-theme";
import { defaultPalette } from "@/src/features/course-theme/palette";
import type { Theme } from "@/src/features/course-theme/api";
import type { Version } from "@/src/entity/course-version";
import { Bell } from "lucide-react";
import Link from "next/link";
import {
  HeaderNavigation,
  ProfileRedirect,
} from "@/src/features/header-action";
import { Header } from "@/src/widgets/header";
import { HeaderLogoProvider } from "@/src/shared/ui/logo/header";
import { CourseThemeScope } from "@/src/features/course-theme/scope";
import { CourseOverview, CourseNavigation } from "@/src/widgets/course";
import { SidebarPortal, SidebarProvider } from "@/src/shared/ui/sidebar";
import { CourseSettings } from "@/src/widgets/course-settings";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import styles from "./CourseTheme.module.css";

const meta = {
  title: "Паттерны/Оформление курса",
  component: ThemePreview,
  args: {
    title: "Основы композиции",
    palette: defaultPalette,
  },
} satisfies Meta<typeof ThemePreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Standard: Story = {};
const darkPalette = {
  primary: "#BFD7FF",
  background: "#112136",
  accent: "#FFCE73",
};
export const Dark: Story = {
  render: (args) => (
    <>
      <CourseThemeScope palette={args.palette} />
      <ThemePreview {...args} />
    </>
  ),
  args: {
    title: "Теория цвета и практика визуальной композиции для начинающих",
    palette: darkPalette,
  },
};
export const Narrow: Story = {
  ...Dark,
  decorators: [
    (Story) => (
      <div className="w-64">
        <Story />
      </div>
    ),
  ],
};
export const Published: Story = {
  name: "Логотип в шапке курса",
  parameters: { layout: "fullscreen" },
  render: ({ title, palette }) => (
    <HeaderLogoProvider>
      <Header>
        <span>Каталог курсов</span>
      </Header>
      <main className="pt-(--header-height)">
        <CourseThemeScope
          palette={palette}
          logo={
            "data:image/svg+xml," +
            encodeURIComponent(
              '<svg xmlns="http://www.w3.org/2000/svg" width="210" height="80"><rect width="210" height="80" rx="16" fill="#166355"/><text x="32" y="54" font-family="Arial" font-size="42" fill="white">АТЛАС</text></svg>',
            )
          }
        />
        <CourseOverview
          course={{
            id: courseId,
            title,
            description: "Работа с формой и цветом",
          }}
        />
      </main>
    </HeaderLogoProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const home = canvas.getByRole("link", { name: "Лотос — перейти в каталог" });
    await expect(home).toHaveAttribute("href", "/catalog/all");
    await expect(
      await within(home).findByRole("img", { name: "Логотип курса" }),
    ).toBeVisible();
    await expect(canvas.queryByText("Обзор")).not.toBeInTheDocument();
  },
};

const courseId = 919;
const path = `/catalog/courses/${courseId}/settings/theme`;
function Shell({ title, children }: { title: string; children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <HeaderLogoProvider>
        <ModalProvider>
          <div className={styles.shell + " min-h-screen bg-base-gray"}>
            <Header>
              <div className="flex min-w-0 items-center gap-[4px] min-[1280px]:gap-4">
                <HeaderNavigation role={2} pathname={path} />
                <Link
                  href="/notifications"
                  aria-label="Уведомления"
                  className="grid size-(--header-icon-size) shrink-0 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Bell aria-hidden size={22} />
                </Link>
                <ProfileRedirect path={path} />
              </div>
            </Header>
            <div className="pt-(--header-height)">
              <SidebarProvider>
                <SidebarPortal>
                  <Typography.Subtitle className="hidden px-3 md:block">
                    {title}
                  </Typography.Subtitle>
                  <CourseNavigation courseId={courseId} pathname={path} />
                </SidebarPortal>
                <Container
                  component="main"
                  className="flex-col gap-3 pb-6 pt-4"
                >
                  <CourseSettings.TabBar courseId={courseId} active="theme" />
                  {children}
                </Container>
              </SidebarProvider>
            </div>
          </div>
        </ModalProvider>
      </HeaderLogoProvider>
    </QueryClientProvider>
  );
}

const versions: Version[] = [
  { id: 17, number: 2, message: "Весенний курс" },
  { id: 12, number: 1, message: "Первая публикация" },
].map((version) => ({
  ...version,
  created_at: "2026-01-01T00:00:00Z",
  restored_from: null,
}));
const initial: Theme = {
  course_id: courseId,
  schema_version: 1,
  updated_at: null,
  palette: meta.args.palette,
  logo_file_id: null,
  logo_url: null,
  is_default: true,
};
const mockTheme =
  (
    mode:
      | "standard"
      | "dark"
      | "empty"
      | "denied"
      | "loading"
      | "broken" = "standard",
  ) =>
  () => {
    let revision = 3;
    let theme: Theme = initial;
    if (mode === "dark")
      theme = { ...initial, palette: darkPalette, is_default: false };
    if (mode === "broken")
      theme = {
        ...initial,
        logo_file_id: 7,
        logo_url: "/missing-logo.png",
        is_default: false,
      };
    const files = new Map<number, string>();
    const upload = spyOn(api.teacher, "uploadFile").mockImplementation(
      async (file) => {
        const id = files.size + 1;
        const url = URL.createObjectURL(file);
        files.set(id, url);
        return {
          id,
          filename: file.name,
          original_filename: file.name,
          file_url: url,
          file_size: file.size,
          mime_type: file.type,
          uploaded_at: new Date().toISOString(),
        };
      },
    );
    const file = spyOn(api, "getFile").mockImplementation((url) => url);
    const request = spyOn(api, "request").mockImplementation(
      async ({ url, method, data }) => {
        if (url === "/organization")
          return { features: { theme_versions: true } };
        if (url?.endsWith("/versions")) return mode === "empty" ? [] : versions;
        if (url?.endsWith("/draft")) return { course_id: courseId, revision };
        if (url?.endsWith("/restore-theme")) {
          if (data.expected_revision !== revision)
            throw { isAxiosError: true, response: { status: 409 } };
          revision++;
          return { course_id: courseId, revision };
        }
        if (mode === "denied")
          throw { isAxiosError: true, response: { status: 403 } };
        if (mode === "loading") return new Promise(() => {});
        if (method === "DELETE") theme = initial;
        if (method === "PUT")
          theme = {
            ...initial,
            palette: data.palette,
            logo_file_id: data.logo_file_id,
            logo_url: files.get(data.logo_file_id) ?? null,
            is_default: false,
            updated_at: new Date().toISOString(),
          };
        return theme;
      },
    );
    return () => {
      files.forEach((url) => URL.revokeObjectURL(url));
      file.mockRestore();
      upload.mockRestore();
      request.mockRestore();
    };
  };
export const Editor: Story = {
  parameters: { layout: "fullscreen" },
  beforeEach: mockTheme(),
  render: ({ title }) => (
    <Shell title={title}>
      <ThemeWorkspace id={courseId} userId={2} title={title} />
    </Shell>
  ),
};
export const EditorDark: Story = {
  ...Editor,
  args: Dark.args,
  beforeEach: mockTheme("dark"),
};
export const Loading: Story = { ...Editor, beforeEach: mockTheme("loading") };
export const Denied: Story = { ...Editor, beforeEach: mockTheme("denied") };
export const EmptyHistory: Story = {
  ...Editor,
  beforeEach: mockTheme("empty"),
};
export const UnavailableLogo: Story = {
  ...Editor,
  beforeEach: mockTheme("broken"),
};
export const InvalidLogo: Story = {
  ...Editor,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.upload(
      await canvas.findByLabelText("Выбрать логотип"),
      new File(["bad"], "logo.png", { type: "image/png" }),
    );
    await expect(
      await canvas.findByText(/исправное изображение/),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Сохранить оформление" }),
    ).toBeDisabled();
  },
};
export const AutomaticContrast: Story = {
  ...Editor,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = await canvas.findByRole("textbox", { name: "Основной" });
    await userEvent.clear(field);
    await userEvent.type(field, "#777777");
    await userEvent.tab();
    await expect(field).toHaveValue("#6E6E6E");
    await expect(
      canvas.getByRole("button", { name: "Сохранить оформление" }),
    ).toBeEnabled();
  },
};
export const Reset: Story = {
  ...EditorDark,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Сбросить тему" }),
    );
    await expect(
      await canvas.findByRole("dialog", { name: "Сбросить тему?" }),
    ).toBeVisible();
  },
};
export const ChooseVersion: Story = {
  ...Editor,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = await canvas.findByText("Выберите версию");
    field.scrollIntoView({ block: "center" });
    await userEvent.click(field);
    await expect(await canvas.findAllByRole("option")).toHaveLength(2);
  },
};
export const Restore: Story = {
  ...Editor,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByText("Выберите версию"));
    await userEvent.click(
      await canvas.findByRole("option", { name: /Весенний курс/ }),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Проверить черновик" }),
    );
    await expect(
      await canvas.findByRole("button", { name: "Восстановить в черновик" }),
    ).toBeEnabled();
  },
};
