import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Disclosure } from "@/src/shared/ui/disclosure";
import { Input } from "@/src/shared/ui/input";

const meta = {
  title: "Компоненты/Раскрывающийся блок",
  component: Disclosure,
  args: {
    label: "Выбрано вопросов · 2",
    children: (
      <ol>
        <li>Какие бывают облака?</li>
        <li>Как образуется дождь?</li>
      </ol>
    ),
  },
} satisfies Meta<typeof Disclosure>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Collapsed: Story = {
  name: "Поиск по свёрнутым вопросам",
  args: { searchable: true },
};
export const Draft: Story = {
  args: {
    label: "Добавить домен",
    defaultOpen: true,
    closeOnEscape: true,
    children: <Input label="Домен" defaultValue="school.example" />,
  },
};
export const Disabled: Story = { args: { disabled: true } };
