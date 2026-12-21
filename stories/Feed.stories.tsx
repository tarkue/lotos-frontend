import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PostCard } from "@/src/pages/feed";
const date = "2026-12-21T09:00:00Z";
const post = {
  id: 1,
  author_name: "Анна Орлова",
  author_id: 7,
  title: "Открытая лекция",
  body: "В пятницу встречаемся в актовом зале.\nНачало в 15:00.",
  published_at: date,
  updated_at: date,
  created_at: date,
  audience: "global" as const,
  course_id: null,
};
const meta = {
  title: "Лотос/Объявления",
  component: PostCard,
  args: { post },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[760px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PostCard>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Global: Story = {};
export const Course: Story = {
  args: {
    post: { ...post, audience: "course", course_id: 3 },
    course: "Основы физики",
    onAction: () => {},
  },
};
export const Narrow: Story = {
  args: {
    post: {
      ...post,
      author_name: null,
      body: "https://example.test/" + "a".repeat(150),
    },
  },
  decorators: [
    (Story) => (
      <div className="max-w-72">
        <Story />
      </div>
    ),
  ],
};
