import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Footer } from "@/src/widgets/footer";

const meta = {
  title: "Паттерны/Подвал",
  component: Footer,
  parameters: {
    docs: {
      description: {
        component:
          "На широком экране сведения об организации слева, внешние ссылки справа. На телефоне ссылки располагаются над сведениями об организации.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "Подвал страницы",
  render: () => <Footer />,
};
