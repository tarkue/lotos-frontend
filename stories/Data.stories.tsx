import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { TableBuilder } from "@/src/shared/ui/table";

const rows = [
  { name: "Инженерный чертёж", progress: "55%" },
  { name: "Цифровая логика", progress: "100%" },
];
const columns = [
  { key: "name" as const, header: "Курс" },
  { key: "progress" as const, header: "Прогресс" },
];

const meta = {
  title: "Компоненты/Таблица",
  parameters: {
    docs: {
      description: {
        component:
          "Показывайте заголовки столбцов и действия в отдельных ячейках. Строки читаются по чередующимся подложкам, при переполнении прокручивается сама таблица.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "С данными",
  render: () => <TableBuilder data={rows} columns={columns} />,
};
export const Empty: Story = {
  name: "Без данных",
  render: () => <TableBuilder data={[]} columns={columns} />,
};
