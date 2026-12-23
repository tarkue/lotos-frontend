import { useState } from "react";
import { CoverPreview, Quota, coverFileOptions } from "@/src/entity/files";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { UploadFile, TransferRow } from "@/src/shared/ui/upload-file";

const meta = {
  title: "Компоненты/Передача файлов",
  component: TransferRow,
  args: { toggle: () => {}, cancel: () => {} },
  render: ({ transfer }) => (
    <Demo key={JSON.stringify(transfer)} transfer={transfer} />
  ),
} satisfies Meta<typeof TransferRow>;
function demoQuota(full = false, cancelled = false) {
  return {
    available_bytes: (full ? 0 : 10485760) + (cancelled ? 2097152 : 0),
    limit_bytes: 12582912,
    reserved_bytes: cancelled ? 0 : 2097152,
    used_bytes: full ? 10485760 : 0,
    over_quota: false,
  };
}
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
      <Quota quota={demoQuota(full, cancelled)} />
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

export const Cover: Story = {
  args: Uploading.args,
  render: () => (
    <div className="mx-auto grid w-full max-w-[700px] gap-2 bg-white p-5 rounded-3xl">
      <h2 className="font-semibold">Изображение курса</h2>
      <Quota quota={demoQuota()} />
      <UploadFile {...coverFileOptions} />
    </div>
  ),
};

export const SavedCover: Story = {
  args: Uploading.args,
  render: () => (
    <div className="grid gap-3">
      <CoverPreview url="/logo.svg" />
      <CoverPreview url="/api/files/41/download?token=obsolete" />
    </div>
  ),
};

export const SelectedDocuments: Story = {
  args: Uploading.args,
  render: () => <UploadFile accept="application/pdf" formatHint="PDF" />,
  play: async ({ canvasElement, userEvent }) => {
    const input =
      canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!;
    await userEvent.upload(
      input,
      new File(["pdf"], "Справка-о-зачислении-на-учебный-курс.pdf", {
        type: "application/pdf",
      }),
    );
  },
};
