import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { SelectField } from "@/src/shared/ui/select/field";

const meta = {
  title: "Паттерны/Банк вопросов/Выбор материала",
  component: SelectField,
  args: {
    label: "Материал черновика",
    placeholder: "Выберите материал",
    onChange: () => {},
    options: [
      { value: "2-3", label: "2. Основы географии / 3. Океаны Земли" },
      { value: "2-4", label: "4. Течения (нет текста)", isDisabled: true },
      {
        value: "2-5",
        label: "5. Влияние океанических течений на климат прибрежных районов Северной Америки",
      },
    ],
  },
  render: (args) => (
    <div className="grid max-w-xl gap-2 text-black">
      <SelectField {...args} />
      {args.errorId && (
        <p role="alert" id={args.errorId} className="text-danger">
          Выберите материал с текстом.
        </p>
      )}
    </div>
  ),
} satisfies Meta<typeof SelectField>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { args: { required: true } };
export const Selected: Story = { args: { initial: "2-3" } };
export const Long: Story = { args: { initial: "2-5" } };
export const Disabled: Story = {
  args: { disabled: true, initial: "2-3" },
};
export const Invalid: Story = {
  args: { required: true, errorId: "bank-error" },
};
export const Focus: Story = {
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByRole("combobox", {
      name: "Материал черновика",
    });
    await userEvent.tab();
    await expect(select).toHaveFocus();
  },
};
