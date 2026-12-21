import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ThemePreview } from "@/src/features/course-theme";

const meta = {
  title: "Паттерны/Оформление курса",
  component: ThemePreview,
  args: {
    title: "Основы композиции",
    palette: { primary: "#1D4ED8", background: "#FFFFFF", accent: "#7E22CE" },
  },
} satisfies Meta<typeof ThemePreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Standard: Story = {};
export const Dark: Story = {
  args: {
    title: "Теория цвета и практика визуальной композиции для начинающих",
    palette: { primary: "#BFD7FF", background: "#112136", accent: "#FFCE73" },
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
  args: { preview: false, logo: "/logo.svg" },
};
