export type Format = {
  label: string;
  before: string;
  sample: string;
  after?: string;
  block?: boolean;
};

export const inlineFormats: Format[] = [
  { label: "Полужирный", before: "**", sample: "текст", after: "**" },
  { label: "Курсив", before: "*", sample: "текст", after: "*" },
  {
    label: "Ссылка",
    before: "[",
    sample: "название",
    after: "](https://example.org)",
  },
  { label: "Формула в строке", before: "$", sample: "a^2 + b^2", after: "$" },
];

export const blocks: Format[] = [
  { label: "Заголовок", before: "## ", sample: "Заголовок" },
  { label: "Подзаголовок", before: "### ", sample: "Подзаголовок" },
  { label: "Маркированный список", before: "- ", sample: "Пункт" },
  { label: "Нумерованный список", before: "1. ", sample: "Пункт" },
  { label: "Список задач", before: "- [ ] ", sample: "Задача" },
  { label: "Цитата", before: "> ", sample: "Цитата" },
  {
    label: "Таблица",
    before: "| ",
    sample: "Понятие",
    after: " | Значение |\n| --- | --- |\n| A | B |",
  },
  {
    label: "Код с языком",
    before: "```python\n",
    sample: "print(42)",
    after: "\n```",
  },
  {
    label: "Формула отдельным блоком",
    before: "$$\n",
    sample: "\\frac{a}{b}",
    after: "\n$$",
  },
];
