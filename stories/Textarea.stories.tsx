import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { TextArea } from "@/src/shared/ui/textarea";

const meta = {
  title: "Компоненты/Многострочное поле",
  component: TextArea,
  parameters: {
    docs: {
      description: {
        component:
          "Используется для описаний, заданий и развёрнутых ответов. Метка и ошибки ведут себя так же, как у однострочного поля.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "Описание",
  args: { label: "Описание курса", rows: 4 },
};
export const Invalid: Story = {
  name: "Ошибка",
  args: { label: "Ответ", defaultValue: "Пример ответа", isValid: false },
};
