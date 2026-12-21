import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Editor, Preview } from "@/src/pages/versions/editor";
import { useState } from "react";
import type { Content } from "@/src/pages/versions/model";
const content: Content = {
  title: "История архитектуры",
  description: "От античности до модернизма",
  modules: [
    {
      title: "Античность",
      position: 2,
      materials: [
        {
          title: "Греческий храм",
          position: 3,
          type: "text",
          text_content:
            "Дорический, ионический и коринфский ордера отличаются формой колонн и капителей.",
        },
      ],
    },
  ],
};
const meta = {
  id: "course-versions",
  title: "Паттерны/Версии курса",
  render: function Interactive(args) {
    const [value, setValue] = useState(args.content);
    return (
      <Editor
        {...args}
        content={value}
        change={setValue}
        locked={args.locked || value !== args.content}
      />
    );
  },
  component: Editor,
  args: {
    original: content,
    content,
    change: () => {},
    generate: () => {},
    locked: false,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-3xl space-y-4 bg-base-raised p-3">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Editor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Draft: Story = {};
export const Unsaved: Story = { args: { locked: true } };
export const Published: Story = { render: () => <Preview content={content} /> };

export const Review: Story = {
  args: {
    content: {
      ...content,
      modules: [
        {
          ...content.modules[0],
          materials: [
            {
              ...content.modules[0].materials[0],
              tests: [
                {
                  title: "Ордер",
                  status: "draft",
                  questions: [
                    {
                      text: "Какой ордер отличается волютами?",
                      options: [
                        { content: "Ионический", is_correct: true },
                        { content: "Дорический", is_correct: false },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
};
