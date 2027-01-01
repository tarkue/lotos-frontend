import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "@/src/shared/ui/button";

const meta = {
  title: "Компоненты/Кнопка",
  component: Button,
  parameters: {
    docs: {
      description: {
        component:
          "Варианты основного, вторичного и опасного действия. Размер кнопки сохраняется для состояний наведения, фокуса и блокировки.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  name: "Основная",
  args: { children: "Сохранить", variant: "primary" },
};
export const Secondary: Story = {
  name: "Вторичная",
  args: { children: "Открыть", variant: "secondary" },
};
export const Danger: Story = {
  name: "Опасное действие",
  args: { children: "Удалить", variant: "danger" },
};
export const Disabled: Story = {
  name: "Недоступная",
  args: { children: "Сохранить", disabled: true },
};
export const Ghost: Story = {
  name: "Без подложки",
  args: { children: "Отмена", variant: "ghost" },
};
export const Muted: Story = {
  name: "Серая подложка",
  args: { children: "Не сохранять", variant: "muted" },
};

export const Plain: Story = {
  name: "Встроенная в карточку",
  args: {
    type: "button",
    variant: "plain",
    size: "none",
    className: "min-h-11 text-left text-primary-hover",
    children: "Открыть материал курса",
  },
};
