import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NoticeRow } from "@/src/pages/notifications";

import { deadline as item } from "./notice-fixture";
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
export const Announcement: Story = {
  name: "Общее объявление",
  args: {
    item: {
      ...item,
      kind: "new_post",
      course_id: null,
      course_title: null,
      due_at: null,
      message: "Расписание каникул",
      link: "/feed/3",
    },
  },
};
