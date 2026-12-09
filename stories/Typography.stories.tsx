import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Typography } from "@/src/shared/ui/typography";

const meta = {
  title: "Основы/Типографика",
  parameters: {
    docs: {
      description: {
        component:
          "Montserrat с кириллицей. Используйте размер заголовка по визуальной роли и тег заголовка по структуре страницы.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Scale: Story = {
  name: "Шкала текста",
  render: () => (
    <div className="grid gap-3">
      <Typography.Heading>Display · 30/36</Typography.Heading>
      <Typography.Title>Heading · 24/32</Typography.Title>
      <Typography.Subtitle>Title · 18/24</Typography.Subtitle>
      <Typography.Body>Body · 16/24</Typography.Body>
      <Typography.Body bold>Body SemiBold · 16/24</Typography.Body>
      <Typography.Caption>Caption · 14/20</Typography.Caption>
      <Typography.Caption bold>Caption SemiBold · 14/20</Typography.Caption>
    </div>
  ),
};
