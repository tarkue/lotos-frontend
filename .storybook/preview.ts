import type { Preview } from "@storybook/nextjs-vite";
import "@fontsource-variable/montserrat";
import "../src/app/globals.css";
import "./preview.css";

export default {
  parameters: {
    layout: "padded",
    nextjs: { appDirectory: true },
    options: {
      storySort: {
        order: ["Дизайн-система", "Основы", "Компоненты", "Паттерны"],
      },
    },
  },
  tags: ["autodocs"],
} satisfies Preview;
