import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { MediaRow } from "@/src/features/media";
const meta = {
  title: "Обучение/Обработка файлов",
  component: MediaRow,
} satisfies Meta<typeof MediaRow>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Queued: Story = {
  args: { title: "Расшифровка", status: "В очереди" },
};
export const Failed: Story = {
  args: {
    title: "Текст документа",
    status: "Ошибка обработки",
    error: "Не удалось прочитать файл",
    action: "Повторить",
  },
};
export const Ready: Story = {
  args: {
    title: "Презентация в PDF",
    status: "Готово",
    ready: true,
    action: "Скачать PDF",
  },
};

export const Student: Story = {
  name: "Ученик · расшифровка",
  render: function Disclosure(args) {
    const [open, setOpen] = useState(false);
    return (
      <MediaRow
        {...args}
        expanded={open}
        action={open ? "Свернуть" : "Открыть"}
        onAction={() => setOpen(!open)}
      >
        {open && (
          <p className="mt-3 rounded-xl bg-base-raised p-3">
            Вода испаряется с поверхности океана.
          </p>
        )}
      </MediaRow>
    );
  },
  args: {
    title: "Расшифровка",
    ready: true,
    status: "Готово",
    action: "Открыть",
    expanded: false,
  },
};
export const Processing: Story = {
  args: { title: "Конспект", status: "В обработке" },
};
export const Loading: Story = {
  args: { title: "Целостность файла", status: "Проверяем статус…" },
};
export const Forbidden: Story = {
  args: {
    title: "Расшифровка",
    status: "Статус недоступен",
    error: "Недостаточно прав для этого действия.",
    action: "Обновить",
  },
};
export const Unavailable: Story = {
  args: { title: "Конспект", status: "Недоступно на вашем тарифе" },
};
