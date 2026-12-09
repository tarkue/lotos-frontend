import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CourseList } from "@/src/entity/course/ui/list";

const meta = {
  title: "Паттерны/Карточка курса",
  parameters: {
    docs: {
      description: {
        component:
          "Обложка, название до двух строк и описание до четырёх строк. Карточка целиком ведёт к курсу. В одном ряду карточки имеют общую высоту.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "Карточки разной длины",
  render: () => (
    <CourseList
      className="grid gap-4 sm:grid-cols-2"
      courses={[
        {
          id: 1,
          title: "Инженерный чертёж",
          description: "Практический курс по основам проектирования.",
        },
        {
          id: 2,
          title: "Цифровая логика: от первого условия к сложной цифровой схеме",
          description:
            "Логические операции и таблицы истинности. В курсе есть теория, упражнения и итоговый тест.",
        },
      ]}
    />
  ),
};
