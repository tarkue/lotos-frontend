import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Container } from "@/src/shared/ui/container";
import { ScrollArea } from "@/src/shared/ui/scroll-area";
import { Label } from "@/src/shared/ui/label";
import { Logo } from "@/src/shared/ui/logo";
import { Link } from "@/src/shared/ui/link";

const meta = {
  title: "Компоненты/Контейнер и прокрутка",
  parameters: {
    docs: {
      description: {
        component:
          "Контейнеры собирают контент в адаптивную колонку. Локальная прокрутка применяется для таблиц, кода и длинных списков.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ContainerWidths: Story = {
  name: "Контейнер",
  render: () => (
    <Container
      variant="small"
      className="rounded-2xl border border-base-border bg-white p-6"
    >
      Содержимое страницы
    </Container>
  ),
};
export const Scroll: Story = {
  name: "Прокрутка",
  render: () => (
    <ScrollArea className="h-36 rounded-lg border border-base-border bg-white p-3">
      {Array.from({ length: 12 }, (_, index) => (
        <p key={index}>Строка {index + 1}</p>
      ))}
    </ScrollArea>
  ),
};
export const TextPrimitives: Story = {
  name: "Логотип, подпись и ссылка",
  render: () => (
    <div className="grid gap-4">
      <Logo />
      <Label required>Название курса</Label>
      <Link href="https://zhendos.ru/#contact" className="text-link">
        Контакты и поддержка
      </Link>
    </div>
  ),
};
