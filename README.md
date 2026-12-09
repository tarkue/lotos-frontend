This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Учебные материалы и H5P

Общий редактор `src/shared/ui/rich-editor` сохраняет Markdown в лекциях, вопросах и описаниях ДЗ. Варианты ответа содержат текст и формулы `$…$`. Выделите текст для форматирования или нажмите `/` для вставки блока.

При создании домашнего задания выберите тип «H5P» над описанием. Откройте Lumi и сохраните упражнение. Описание задания заполняется отдельно. Для настройки укажите `NEXT_PUBLIC_H5P_LUMI_ORIGIN` с отдельным HTTPS-адресом сервиса; инструкция находится в `h5p-lumi/README.md` репозитория бэкенда.

Типы «Верно / неверно» и «Опубликованный пакет» используют выделенный проигрыватель `NEXT_PUBLIC_H5P_PLAYER_ORIGIN`. Инструкция для прежних форматов находится в `h5p-player/README.md` репозитория бэкенда. Баллы видны внутри упражнения.

## Storybook

`npm run storybook` открывает каталог компонентов на порту 6006. `npm run build-storybook` собирает статическую версию в `storybook-static/`.

Для запуска через Docker Compose используйте `docker compose up --build storybook`. Контейнер отдаёт статическую сборку, а порт доступен на localhost. Переменная `STORYBOOK_PORT` задаёт порт на хосте.

Сценарии находятся в `stories/` и используют компоненты приложения с демонстрационными данными. В разделе «Дизайн-система» собраны правила из Figma и документа по компонентам. Адрес документа для ссылки «Правовая информация» в приложении задаётся через `NEXT_PUBLIC_LEGAL_INFORMATION_URL`.
