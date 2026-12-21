import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Icon } from "@/src/shared/ui/icon";
import type { glyphs } from "@/src/shared/ui/icon/props";

const glyphs: glyphs[] = [
  "add",
  "add-user",
  "ai",
  "arrow-down",
  "arrow-left",
  "arrow-right",
  "arrow-up",
  "change",
  "close",
  "comment",
  "done",
  "download",
  "file",
  "filter",
  "homework",
  "like-outline",
  "like-filled",
  "dislike-outline",
  "dislike-filled",
  "drag-handle",
  "list",
  "lock",
  "minus",
  "password",
  "presentation",
  "return",
  "search",
  "send",
  "sort",
  "test",
  "text",
  "time",
  "trash",
  "user",
  "users",
  "video",
];

const meta = {
  title: "Основы/Иконки",
  parameters: {
    docs: {
      description: {
        component:
          "Векторные иконки масштабируются до 12, 16, 20 и 24 px. Декоративные иконки скрыты от скринридера, кнопки с иконкой имеют текстовую метку для доступности.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Sizes: Story = {
  name: "Размеры",
  render: () => (
    <div className="flex items-end gap-6">
      {(["12", "16", "20", "24"] as const).map((size) => (
        <div key={size} className="grid justify-items-center gap-2">
          <Icon glyph="comment" size={size} color="black" />
          <span className="text-sm">{size} px</span>
        </div>
      ))}
    </div>
  ),
};
export const Library: Story = {
  name: "Набор иконок",
  render: () => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {glyphs.map((glyph) => (
        <li key={glyph} className="flex min-w-0 items-center gap-2 text-sm">
          <Icon glyph={glyph} size="20" color="black" />
          {glyph}
        </li>
      ))}
    </ul>
  ),
};
