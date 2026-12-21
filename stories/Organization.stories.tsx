import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { OrganizationStatus } from "@/src/widgets/login-form/organization";

const meta = {
  title: "Вход/Организация",
  component: OrganizationStatus,
  args: { retry: () => undefined },
  decorators: [
    (Story) => (
      <div className="flex max-w-[500px] flex-col gap-5 rounded-2xl bg-white p-4 [overflow-wrap:anywhere] sm:p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof OrganizationStatus>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = { name: "Загрузка" };
export const Ready: Story = {
  name: "Организация",
  args: { name: "Школа Лотос" },
};
export const Unknown: Story = {
  name: "Неизвестный домен",
  args: { error: "Организация не найдена. Проверьте адрес сайта." },
};
export const Offline: Story = {
  name: "Нет связи",
  args: { error: "Проверьте подключение к сети и попробуйте ещё раз." },
};
