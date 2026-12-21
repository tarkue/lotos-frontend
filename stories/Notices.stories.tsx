import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NoticeRow } from "@/src/pages/notifications/notice-row";

const item = {
  id: 1,
  course_id: 12,
  entity_id: 3,
  kind: "test_deadline" as const,
  course_title: "Введение в математический анализ",
  message: "До закрытия теста осталось не более суток",
  created_at: "2026-12-19T09:00:00Z",
  due_at: "2026-12-20T09:00:00Z",
  read_at: null,
};
const meta = {
  title: "Уведомления/Запись",
  component: NoticeRow,
  decorators: [
    (Story) => (
      <ul className="mx-auto max-w-[760px] rounded-2xl bg-white">
        <Story />
      </ul>
    ),
  ],
  args: { item, busy: false, onRead: () => {} },
} satisfies Meta<typeof NoticeRow>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Deadline: Story = { name: "Новый срок" };
export const Read: Story = {
  name: "Прочитано",
  args: { item: { ...item, read_at: item.created_at } },
};
