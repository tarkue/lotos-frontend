import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RoleType } from "@/src/shared/api/exports";
import {
  PostCard,
  Feed,
  matchesAudience,
  type Post,
  type FeedSource,
} from "@/src/pages/feed";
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
      <div className="bg-base-sunken min-h-screen">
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

const courses = [
  { id: 7, title: "Основы физики" },
  { id: 8, title: "Математика" },
];
function Demo({ empty = false, student = false, denied = false }) {
  const [client] = useState(() => new QueryClient());
  const [source] = useState(() => {
    let posts: Post[] = empty
      ? []
      : [
          { ...post, audience: "course", course_id: 7 },
          {
            ...post,
            id: 2,
            title: "Материалы занятия по математике",
            audience: "course",
            course_id: 8,
          },
        ];
    let next = 3;
    const api: FeedSource = {
      courses: async () => courses,
      list: async (filters) => {
        const q = filters.q?.toLowerCase();
        const visible = posts.filter(
          (item) =>
            matchesAudience(item, filters) &&
            (!q ||
              item.title.toLowerCase().includes(q) ||
              item.body.toLowerCase().includes(q)),
        );
        return {
          posts: visible,
          total: visible.length,
          total_pages: Number(!!visible.length),
        };
      },
      create: async (data) => {
        if (denied) throw new Error("Нет прав на публикацию");
        const item = { ...post, ...data, id: next++ };
        posts = [item, ...posts];
        return item;
      },
      edit: async (id, data) => {
        const item = { ...posts.find((p) => p.id === id)!, ...data };
        posts = posts.map((p) => (p.id === id ? item : p));
        return item;
      },
      remove: async (id) => {
        posts = posts.filter((p) => p.id !== id);
        return { message: "Post deleted successfully" };
      },
    };
    return api;
  });
  return (
    <QueryClientProvider client={client}>
      <Feed
        userId={7}
        role={student ? RoleType.STUDENT : RoleType.ADMIN}
        source={source}
      />
    </QueryClientProvider>
  );
}
export const Prototype: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <Demo />,
};
export const Author: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "По курсам" }),
    );
    await userEvent.click(
      await canvas.findByRole("combobox", { name: "Курс" }),
    );
    await userEvent.click(
      await canvas.findByRole("option", { name: "Основы физики" }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Создать" }),
    );
    await canvas.findByRole("dialog");
  },
};
export const Empty: Story = { render: () => <Demo empty /> };
export const Reader: Story = { render: () => <Demo student /> };

export const ChooseRecipient: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "По курсам" }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Создать" }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Опубликовать" }),
    );
    await canvas.findByText("Выберите курс", { selector: "p" });
  },
};
export const PublishError: Story = {
  render: () => <Demo denied />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Создать" }),
    );
    await userEvent.type(await canvas.findByLabelText("Заголовок"), post.title);
    await userEvent.type(
      await canvas.findByLabelText("Текст объявления"),
      post.body,
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Опубликовать" }),
    );
    await canvas.findByRole("alert");
  },
};
