import { CodeExamples, CodeResults } from "@/src/entity/homework";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
const meta = {
  title: "Обучение/Программирование",
  component: CodeResults,
} satisfies Meta<typeof CodeResults>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Review: Story = {
  args: {
    examples: [{ stdin: "2 3", stdout: "5" }],
    results: [
      { hidden: false, status: "wrong_answer", stdout: "4" },
      { hidden: true, status: "timeout" },
    ],
  },
  render: (args) => (
    <div className="max-w-xl space-y-4">
      <CodeExamples
        config={{
          runtime: { language: "Python", version: "3.12", profile: "default" },
          starter: "",
          public: [{ stdin: "2 3", stdout: "5" }],
        }}
      />
      <CodeResults {...args} />
    </div>
  ),
};
export const Success: Story = {
  args: {
    results: [
      { hidden: false, status: "passed" },
      { hidden: true, status: "passed" },
    ],
  },
};
