import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MultiSelect, Select } from "@/src/shared/ui/select";

const groups = [
  { label: "РИ-32", value: "32" },
  { label: "РИ-33", value: "33" },
];

const meta = {
  title: "Компоненты/Выпадающий список",
  parameters: {
    docs: {
      description: {
        component:
          "Выбор из предложенных вариантов. Поле поддерживает одиночный и множественный выбор с клавиатуры.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Single: Story = {
  name: "Один вариант",
  render: () => (
    <Select
      aria-label="Группа"
      placeholder="Выберите группу"
      options={groups}
    />
  ),
};
export const Multiple: Story = {
  name: "Несколько вариантов",
  render: () => (
    <MultiSelect
      aria-label="Группы"
      placeholder="Выберите группы"
      options={groups}
    />
  ),
};
