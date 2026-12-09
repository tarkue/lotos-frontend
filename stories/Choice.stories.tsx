import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { RadioField } from "@/src/shared/ui/radio";
import { Toggle } from "@/src/shared/ui/toggle";

const meta = {
  title: "Компоненты/Элементы выбора",
  parameters: {
    docs: {
      description: {
        component:
          "Флажки позволяют выбрать несколько вариантов. Радиокнопки с общим именем позволяют выбрать только один. Нажатие на подпись меняет выбор.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Checkboxes: Story = {
  name: "Чекбоксы",
  render: () => (
    <div className="grid gap-3">
      <CheckboxField field="Получать уведомления" defaultChecked />
      <CheckboxField field="Показывать завершённые" />
      <CheckboxField field="Недоступно" disabled />
    </div>
  ),
};
export const RadioButtons: Story = {
  name: "Радиокнопки",
  render: () => (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold">Получатели</legend>
      <RadioField name="recipients" field="Все студенты" defaultChecked />
      <RadioField name="recipients" field="По группам" />
    </fieldset>
  ),
};
export const Pressed: Story = {
  name: "Переключатель",
  render: () => (
    <Toggle
      aria-label="Закрепить"
      className="rounded-lg border border-base-border px-3 py-2"
    >
      Закрепить
    </Toggle>
  ),
};
