import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { CloseModal } from "@/src/shared/ui/modal";

const meta = {
  title: "Компоненты/Закрытие диалога",
  component: CloseModal,
  args: { close: fn() },
} satisfies Meta<typeof CloseModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "Закрыть" };
export const Disabled: Story = {
  name: "Идёт сохранение",
  args: { disabled: true },
};
