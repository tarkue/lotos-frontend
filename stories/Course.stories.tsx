import { CourseOverview } from "@/src/widgets/course";
import { within, expect } from "storybook/test";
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

const course = {
  id: 1,
  title: "Инженерный чертёж",
  description: "Постройте три вида ступенчатой детали.",
};
const unit = { title: "Читаем проекции", position: 1 };
const lesson = {
  title: "Что видно с каждой стороны",
  position: 1,
  type: "text",
};

const modules = [
  {
    ...unit,
    id: 42,
    course_id: course.id,
    materials: [{ ...lesson, id: 63 }],
  },
];

export const Current: Story = {
  name: "Обзор текущего курса",
  render: () => <CourseOverview course={course} modules={modules} />,
};

export const Archived: Story = {
  name: "Обзор сохранённой версии",
  render: () => (
    <CourseOverview course={course} modules={modules} version="15" />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole("link", { name: lesson.title });
    await expect(link).toHaveAttribute(
      "href",
      "/catalog/courses/1/42/63?version=15",
    );
  },
};
