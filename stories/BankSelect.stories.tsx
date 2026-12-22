import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { NativeSelect } from "@/src/shared/ui/native-select";

const meta = {
  title: "Паттерны/Банк вопросов/Выбор материала",
  component: NativeSelect,
  render: (args) => (
    <div className="grid max-w-xl gap-2 text-black">
      <label htmlFor="bank-material">Материал черновика</label>
      <NativeSelect
        {...args}
        id="bank-material"
        aria-describedby={args["aria-invalid"] ? "bank-error" : undefined}
      >
        <option value="">Выберите материал</option>
        <option value="2-3">2. Основы географии / 3. Океаны Земли</option>
        <option value="2-4" disabled>
          4. Течения (нет текста)
        </option>
        <option value="2-5">
          5. Влияние океанических течений на климат прибрежных районов Северной
          Америки
        </option>
      </NativeSelect>
      {args["aria-invalid"] && (
        <p role="alert" id="bank-error" className="text-danger">
          Выберите материал с текстом.
        </p>
      )}
    </div>
  ),
} satisfies Meta<typeof NativeSelect>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { args: { defaultValue: "", required: true } };
export const Selected: Story = { args: { defaultValue: "2-3" } };
export const Long: Story = { args: { defaultValue: "2-5" } };
export const Disabled: Story = {
  args: { disabled: true, defaultValue: "2-3" },
};
export const Invalid: Story = {
  args: { required: true, "aria-invalid": true, className: "border-danger" },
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
