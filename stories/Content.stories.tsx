import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { RichEditor } from "@/src/shared/ui/rich-editor";
import { UploadFile } from "@/src/shared/ui/upload-file";

const content =
  "## Законы логики\n\nНапишите текст, вставьте ссылку или нажмите / для выбора блока.\n\n- Первый пункт\n- Второй пункт\n\n| Вход | Выход |\n| --- | --- |\n| 0 | 1 |";
function EditorExample() {
  const [value, setValue] = useState(content);
  return (
    <RichEditor label="Содержимое лекции" value={value} onChange={setValue} />
  );
}
function UploadExample() {
  return (
    <UploadFile
      accept="application/pdf"
      maxSize={10 * 1024 * 1024}
      formatHint="PDF до 10 МиБ"
    />
  );
}

const meta = {
  title: "Компоненты/Содержимое урока",
  parameters: {
    docs: {
      description: {
        component:
          "Редактор поддерживает заголовки, списки, таблицы, формулы, изображения и блоки кода. Предпросмотр использует стили чтения лекции.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Editing: Story = {
  name: "Редактор лекции",
  render: () => <EditorExample />,
};
export const Reading: Story = {
  name: "Чтение лекции",
  render: () => <MarkdownContent content={content} />,
};
export const Upload: Story = {
  name: "Загрузка файла",
  render: () => <UploadExample />,
};
