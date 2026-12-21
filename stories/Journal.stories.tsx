import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { HistoryCard } from "@/src/pages/journal/history";
const meta = {
  title: "Паттерны/Журнал курса",
  component: HistoryCard,
  parameters: { backgrounds: { default: "light" } },
} satisfies Meta<typeof HistoryCard>;
export default meta;
type Story = StoryObj<typeof meta>;
const change = {
  id: 1,
  record_id: 8,
  actor_id: 17,
  changed_at: "2026-12-21T09:15:00Z",
  action: "update",
  entity_type: "grade",
  before: { value: 0, comment: "Нет работы" },
  after: { value: 90, comment: "Получена исправленная работа" },
} as const;
export const Grade: Story = { args: { change } };
export const Mobile: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 320, maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
  args: {
    change: {
      ...change,
      entity_type: "attendance",
      before: { status: "absent" },
      after: { status: "late" },
    },
  },
};
export const LongTopic: Story = {
  args: {
    change: {
      ...change,
      entity_type: "session",
      before: { topic: "Симметрия" },
      after: {
        topic:
          "Преобразование координат и симметрия относительно произвольной прямой на плоскости",
      },
    },
  },
};
