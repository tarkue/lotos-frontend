import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useArgs, useState } from "storybook/preview-api";
import { expect, userEvent, within } from "storybook/test";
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
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await document.fonts.ready;
    const card = canvas.getByRole("article");
    const question = canvas.getByText(args.item.text);
    const answers = canvas.getByRole("button", { name: "Ответы" });
    const edit = canvas.getByRole("button", { name: "Изменить" });
    const category = canvas.getByText(args.item.category, { exact: false });
    await expect(question.getBoundingClientRect().width).toBeGreaterThan(
      card.clientWidth / 2,
    );
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    for (const button of [answers, edit]) {
      await expect(button.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        category.getBoundingClientRect().bottom,
      );
    }
    await expect(
      canvas.getByRole("checkbox", { name: args.item.text }),
    ).toBeChecked();
    await userEvent.click(answers);
    await expect(answers).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByText(/Верно · Тихий/)).toBeVisible();
    await userEvent.click(answers);
  },
};
