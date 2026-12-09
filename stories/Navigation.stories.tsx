import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import Pagination from "@/src/shared/ui/pagination";
import { Tab } from "@/src/shared/ui/tab";

const items = [
  "Инженерный чертёж: три вида ступенчатой детали",
  "Цифровая логика",
  "Мои задания",
] as const;

const meta = {
  title: "Компоненты/Навигация",
  parameters: {
    docs: {
      description: {
        component:
          "Пункты боковой навигации показывают активный раздел. Длинное название сокращается многоточием, полное название доступно при наведении. Пагинация показывает текущую страницу.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tabs: Story = {
  name: "Боковые вкладки",
  render: () => (
    <div className="w-full max-w-72 bg-white p-3">
      <Tab.Map elements={items} defaultValue={items[0]} />
    </div>
  ),
};
export const Pages: Story = {
  name: "Пагинация",
  render: () => <Pagination total={10} selected={1} />,
};
