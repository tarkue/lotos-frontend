import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "@/src/shared/ui/button";
import { Loader } from "@/src/shared/ui/loader";
import { ProgressBar } from "@/src/shared/ui/progress-bar";
import { toast, Toaster } from "@/src/shared/ui/toast";
import { Timer } from "@/src/shared/ui/timer/timer";

const meta = {
  title: "Компоненты/Обратная связь",
  parameters: {
    docs: {
      description: {
        component:
          "Тосты появляются внизу и закрываются по крестику или автоматически. Прогресс и индикатор загрузки помогают различить ожидание и завершение.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Toasts: Story = {
  name: "Уведомления",
  render: () => (
    <>
      <Toaster />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => toast({ title: "Изменения сохранены" })}>
          Успех
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast({ title: "Проверьте форму", variant: "warning" })
          }
        >
          Предупреждение
        </Button>
        <Button
          variant="danger"
          onClick={() => toast({ title: "Ошибка отправки", variant: "error" })}
        >
          Ошибка
        </Button>
      </div>
    </>
  ),
};
export const Progress: Story = {
  name: "Прогресс",
  render: () => (
    <div className="grid max-w-lg gap-5">
      <ProgressBar percent={0} />
      <ProgressBar percent={45} />
      <ProgressBar percent={100} />
    </div>
  ),
};
export const Activity: Story = {
  name: "Загрузка и таймер",
  render: () => (
    <div className="grid gap-5">
      <Loader />
      <Timer time={{ minutes: 8, seconds: 42 }} />
    </div>
  ),
};
