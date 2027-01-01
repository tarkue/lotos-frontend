import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useArgs, useState } from "storybook/preview-api";
import { Button } from "@/src/shared/ui/button";
import { Editor, Question } from "@/src/pages/bank";
const meta = {
  title: "Паттерны/Банк вопросов",
  component: Question,
  args: {
    item: {
      id: 1,
      text: "Какой океан самый большой?",
      category: "География",
      difficulty: "easy",
      generated_by_nn: false,
      type: "single",
      options: [
        { content: "Тихий", is_correct: true },
        { content: "Индийский", is_correct: false },
      ],
    },
    checked: false,
    toggle: () => {},
    edit: () => {},
  },
  render: function Example(args) {
    const [, updateArgs] = useArgs();
    const [editing, edit] = useState(false);
    if (editing)
      return (
        <div className="grid max-w-xl gap-4 rounded-2xl bg-white p-4">
          <Editor item={args.item} disabled={false} onEdit={() => {}} />
          <Button variant="secondary" onClick={() => edit(false)}>
            Отмена
          </Button>
        </div>
      );
    return (
      <Question
        {...args}
        edit={() => edit(true)}
        toggle={() => updateArgs({ checked: !args.checked })}
      />
    );
  },
} satisfies Meta<typeof Question>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Mobile: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 320, maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
  args: {
    checked: true,
    item: {
      ...meta.args.item,
      difficulty: "hard",
      generated_by_nn: true,
      category: "Физическая география материков и океанов",
    },
  },
};
