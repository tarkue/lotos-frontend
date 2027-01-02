import { expect, userEvent, within } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SelectField } from "@/src/shared/ui/select/field";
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

const materials = [
  { value: "2-3", label: "2. Основы географии / 3. Океаны Земли" },
  { value: "2-4", label: "4. Течения (нет текста)", isDisabled: true },
  {
    value: "2-5",
    label:
      "5. Влияние океанических течений на климат прибрежных районов Северной Америки",
  },
];
const field = {
  label: "Материал черновика",
  placeholder: "Выберите материал",
  options: materials,
  onChange: () => {},
};

export const Labeled: Story = {
  name: "Обязательное поле с подписью",
  render: () => (
    <SelectField {...field} required clearable className="max-w-xl" />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole("combobox", { name: field.label });
    await expect(canvas.getByText(field.placeholder)).toBeVisible();
    await expect(select).toHaveAttribute("aria-required", "true");
    await userEvent.tab();
    await expect(select).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(
      await canvas.findByRole("option", { name: materials[1].label }),
    ).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText(materials[0].label)).toBeVisible();
    await userEvent.keyboard("{Backspace}");
    await expect(canvas.getByText(field.placeholder)).toBeVisible();
  },
};

export const FieldStates: Story = {
  name: "Длинное значение, блокировка и ошибка",
  render: () => (
    <div className="grid max-w-xl gap-4 text-black">
      <SelectField {...field} initial="2-5" />
      <SelectField
        {...field}
        label="Выбранный материал"
        initial="2-3"
        disabled
      />
      <div>
        <SelectField
          {...field}
          label="Материал для вопросов"
          required
          errorId="material-error"
        />
        <p role="alert" id="material-error" className="text-danger">
          Выберите материал с текстом.
        </p>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(materials[2].label)).toBeVisible();
    await expect(canvas.getByLabelText("Выбранный материал")).toBeDisabled();
    await expect(canvas.getByText(materials[0].label)).toBeVisible();
    const invalid = canvas.getByRole("combobox", {
      name: "Материал для вопросов",
    });
    await expect(invalid).toHaveAttribute("aria-invalid", "true");
    await expect(invalid).toHaveAttribute(
      "aria-errormessage",
      canvas.getByRole("alert").id,
    );
  },
};
