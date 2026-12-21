import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MediaRow } from "@/src/features/media/row";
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
  args: { title: "Презентация в PDF", status: "Готово", action: "Скачать PDF" },
};
import { ResultBody } from "@/src/features/media/result";
import { Button } from "@/src/shared/ui/button";
export const Student: Story = {
  render: function Example(args) {
    const [open, setOpen] = useState(true);
    return (
      <div className="max-w-80 rounded-xl border border-base-border p-4 [overflow-wrap:anywhere]">
        <div id="example">
          <video
            controls
            className="w-full"
            src="/fixtures/player-sample.mp4"
          />
        </div>
        <h3 className="my-3 font-semibold">
          Дополнительные_материалы_к_лекции_гидросфера.mp4
        </h3>
        <MediaRow
          {...args}
          expanded={open}
          action={open ? "Свернуть" : "Открыть"}
          onAction={() => setOpen(!open)}
        />
      </div>
    );
  },
  name: "Ученик · расшифровка",
  args: {
    title: "Расшифровка",
    status: "Готово",
    action: "Свернуть",
    children: (
      <div className="mt-3 space-y-3 rounded-xl bg-base-raised p-3">
        <p>Скачать субтитры</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary">SRT</Button>
          <Button variant="secondary">VTT</Button>
        </div>
        <ResultBody
          playerId="example"
          data={{
            text: "",
            segments: [
              { start: 1, text: "Вода испаряется с поверхности океана." },
            ],
          }}
        />
      </div>
    ),
  },
};
