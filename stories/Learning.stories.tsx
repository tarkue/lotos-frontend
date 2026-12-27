import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { within } from "storybook/test";
import { TanstackQueryProvider } from "@/src/shared/context/tanstack";
import { AuthProvider } from "@/src/shared/api/context/auth-context";
import { MaterialCard } from "@/src/entity/material/ui/card";
import { MaterialVideoViewer } from "@/src/entity/material/ui/content/content-viewers/video-viewer";
import { ModuleCard } from "@/src/entity/module/ui/card";
import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { Header } from "@/src/widgets/header";

const meta = {
  title: "Паттерны/Навигация и уроки",
  parameters: {
    docs: {
      description: {
        component:
          "Шапка, модули и уроки связывают уровни навигации. Заблокированный урок помечается замком. Плеер показывает краткое содержание отдельно от видео.",
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const GlobalNavigation: Story = {
  name: "Шапка",
  render: () => (
    <TanstackQueryProvider>
      <AuthProvider>
        <div className="relative min-h-24 [&>header]:absolute">
          <Header />
        </div>
      </AuthProvider>
    </TanstackQueryProvider>
  ),
  play: async ({ canvasElement }) => {
    const header = await within(canvasElement).findByRole("banner");
    await within(header).findByRole("link", { name: "Лотос" });
  },
};

export const Outline: Story = {
  name: "Модули и уроки",
  render: () => (
    <div className="grid max-w-xl gap-3 rounded-2xl bg-white p-4">
      <ModuleCard
        module={{ id: 1, course_id: 1, title: "Модуль 1. Основы", position: 1 }}
      />
      <MaterialCard
        href="#lesson"
        material={{
          id: 1,
          type: MaterialType.TEXT,
          title: "Три вида детали",
          position: 1,
        }}
      />
      <MaterialCard
        href="#video"
        material={{
          id: 2,
          type: MaterialType.VIDEO,
          title: "Видеоразбор",
          position: 2,
          is_locked: true,
        }}
      />
    </div>
  ),
};

export const Video: Story = {
  name: "Видео и транскрипция",
  render: () => (
    <MaterialVideoViewer
      url="/fixtures/player-sample.mp4"
      transcript="Краткое содержание видео. Здесь показан вывод из демонстрационного урока."
    />
  ),
};
