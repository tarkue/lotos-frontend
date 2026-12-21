import { expect, userEvent, within } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Input } from "@/src/shared/ui/input";
import { Icon } from "@/src/shared/ui/icon";

const meta = {
  title: "Компоненты/Поле ввода",
  component: Input,
  parameters: {
    docs: {
      description: {
        component:
          "48 px. Метка плавно переносится к границе при фокусе и остаётся наверху после заполнения. Цвет метки в фокусе совпадает с контуром.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "Пустое",
  args: { label: "Название курса" },
};
export const Filled: Story = {
  name: "Заполненное",
  args: { label: "Название курса", defaultValue: "Инженерный чертёж" },
};
export const Invalid: Story = {
  name: "Ошибка",
  render: () => (
    <div className="grid gap-2">
      <Input
        label="Электронная почта"
        defaultValue="ошибка"
        isValid={false}
        aria-describedby="input-error"
      />
      <p id="input-error" className="text-sm text-red">
        Введите адрес почты
      </p>
    </div>
  ),
};
export const Disabled: Story = {
  name: "Недоступное",
  args: { label: "Группа", defaultValue: "РИ-32", disabled: true },
};
export const Search: Story = {
  name: "Поиск",
  render: () => (
    <Input
      type="search"
      placeholder="Найти"
      leftIcon={<Icon glyph="search" color="dark-gray" size="20" />}
    />
  ),
};

export const WithExample: Story = {
  name: "Метка и пример ввода",
  args: { label: "Электронная почта", placeholder: "student@example.com", type: "email" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Электронная почта" });
    await userEvent.click(canvas.getByText("Электронная почта"));
    await expect(field).toHaveFocus();
    await userEvent.type(field, "student@example.com");
    await userEvent.tab();
    await expect(field).toHaveValue("student@example.com");
    await expect(field).not.toHaveFocus();
  },
};

export const WithAction: Story = {
  name: "Поле с отдельной кнопкой",
  render: () => (
    <Input
      label="Название курса"
      placeholder="Например, инженерный чертёж"
      rightIcon={<button type="button" aria-label="Справка по названию">?</button>}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Название курса" });
    const action = canvas.getByRole("button", { name: "Справка по названию" });
    await userEvent.click(field);
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await userEvent.click(action);
    await expect(action).toHaveFocus();
  },
};
