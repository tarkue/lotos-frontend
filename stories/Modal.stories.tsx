import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal/ui/unsaved-changes";

function ModalExample() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("");
  const finish = (action: string) => {
    setResult(action);
    setOpen(false);
  };
  return (
    <div className="grid gap-3">
      <Button onClick={() => setOpen(true)}>Открыть предупреждение</Button>
      <p aria-live="polite">{result}</p>
      {open && (
        <UnsavedChangesDialog
          canSave
          onCancel={() => finish("Продолжить редактирование")}
          onDiscard={() => finish("Закрыто без сохранения")}
          onSave={() => finish("Изменения сохранены")}
        />
      )}
    </div>
  );
}

const meta = {
  title: "Паттерны/Несохранённые изменения",
  parameters: {
    docs: {
      description: {
        component:
          "Три действия оформляются по приоритету. Отмена без подложки, закрытие без сохранения с нейтральной подложкой, сохранение выделено основным цветом.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "Предупреждение",
  render: () => <ModalExample />,
};
