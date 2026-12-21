import { useState } from "react";
import { Quota } from "@/src/entity/files/ui/teacher-upload";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { TransferRow } from "@/src/shared/ui/upload-file";

const meta = {
  title: "Компоненты/Передача файлов",
  component: TransferRow,
  args: { toggle: () => {}, cancel: () => {} },
  render: ({ transfer }) => (
    <Demo key={JSON.stringify(transfer)} transfer={transfer} />
  ),
} satisfies Meta<typeof TransferRow>;
function Demo({
  transfer,
}: {
  transfer: import("@/src/shared/ui/upload-file").Transfer;
}) {
  const [item, setItem] = useState(transfer);
  const [cancelled, setCancelled] = useState(false);
  const full = item.error?.startsWith("Недостаточно");
  return (
    <div className="mx-auto grid max-w-md gap-3">
      <Quota
        quota={{
          available_bytes: (full ? 0 : 10485760) + (cancelled ? 2097152 : 0),
          limit_bytes: 12582912,
          reserved_bytes: cancelled ? 0 : 2097152,
          used_bytes: full ? 10485760 : 0,
          over_quota: false,
        }}
      />
      {cancelled ? (
        <p role="status">Загрузка отменена</p>
      ) : (
        <TransferRow
          transfer={item}
          cancel={() => setCancelled(true)}
          toggle={() =>
            setItem({
              ...item,
              phase: item.phase === "Загрузка" ? "На паузе" : "Загрузка",
              retry: false,
              error: undefined,
            })
          }
        />
      )}
    </div>
  );
}
export default meta;
type Story = StoryObj<typeof meta>;
const file = {
  name: "Наглядное_введение_в_математический_анализ_и_теорию_рядов.mp4",
  percent: 42,
};
export const Uploading: Story = {
  args: { transfer: { ...file, phase: "Загрузка" } },
};
export const Paused: Story = {
  args: { transfer: { ...file, phase: "На паузе" } },
};
export const Retry: Story = {
  args: {
    transfer: {
      ...file,
      phase: "Ошибка",
      error: "Соединение прервано",
      retry: true,
    },
  },
};
export const Full: Story = {
  args: {
    transfer: {
      ...file,
      percent: 0,
      phase: "Ошибка",
      error: "Недостаточно места. Выберите файл меньшего размера.",
    },
  },
};

export const Preparing: Story = {
  args: { transfer: { ...file, percent: 0, phase: "Подготовка" } },
};
export const Checking: Story = {
  args: { transfer: { ...file, percent: 100, phase: "Проверка" } },
};
export const Cancelling: Story = {
  args: { transfer: { ...file, phase: "Отмена" } },
};
