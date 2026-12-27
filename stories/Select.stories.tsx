import { expect, userEvent, within } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MultiSelect, Select } from "@/src/shared/ui/select";

const groups = [
  { label: "РИ-32", value: "32" },
  { label: "РИ-33", value: "33" },
];

const meta = {
  title: "Компоненты/Выпадающий список",
  parameters: {
    docs: {
      description: {
        component:
          "Выбор из предложенных вариантов. Поле поддерживает одиночный и множественный выбор с клавиатуры.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Single: Story = {
  name: "Один вариант",
  render: () => (
    <Select
      aria-label="Группа"
      placeholder="Выберите группу"
      options={groups}
    />
  ),
};
export const KeyboardFocus: Story = {
  name: "Выбранная группа и фокус клавиатуры",
  render: () => (
    <Select
      aria-label="Группа"
      defaultValue={groups[0]}
      options={[...groups, { label: "РИ-34 (набор закрыт)", value: "34" }]}
      isOptionDisabled={(option) => option.value === "34"}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("combobox", { name: "Группа" });
    field.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const selected = await canvas.findByRole("option", { name: "РИ-32" });
    const active = canvas.getByRole("option", { name: "РИ-33" });
    const closed = canvas.getByRole("option", { name: /набор закрыт/ });
    await expect(selected).toHaveStyle({ fontWeight: "600" });
    await expect(active).toHaveStyle({ outlineStyle: "solid" });
    await expect(closed).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(closed);
    await expect(field).toHaveAttribute("aria-expanded", "true");
  },
};

export const Multiple: Story = {
  name: "Несколько вариантов",
  render: () => (
    <MultiSelect
      aria-label="Группы"
      placeholder="Выберите группы"
      options={groups}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("combobox", { name: "Группы" });
    await userEvent.click(field);
    await userEvent.click(await canvas.findByRole("option", { name: "РИ-32" }));
    await userEvent.click(field);
    await userEvent.click(await canvas.findByRole("option", { name: "РИ-33" }));
    await expect(canvas.getByText("РИ-32")).toBeInTheDocument();
    await expect(canvas.getByText("РИ-33")).toBeInTheDocument();
  },
};
