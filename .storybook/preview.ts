import type { Preview } from "@storybook/nextjs-vite";
import { DEFAULT_BACKGROUNDS } from "storybook/backgrounds";
import { useEffect } from "storybook/preview-api";
import "@fontsource-variable/montserrat";
import "../src/app/globals.css";
import "./preview.css";

export default {
  decorators: [
    (Story, { canvasElement, globals, parameters }) => {
      // The backgrounds toolbar paints the canvas outside the story root.
      const selection = globals.backgrounds;
      const name = typeof selection === "string" ? selection : selection?.value;
      const { disable, options = DEFAULT_BACKGROUNDS } =
        parameters.backgrounds ?? {};
      const option = !disable && name ? options[name] : undefined;
      const color = typeof option === "string" ? option : option?.value;
      useEffect(() => {
        if (!color) return;
        canvasElement.style.setProperty("--field-surface", color);
        return () => {
          canvasElement.style.removeProperty("--field-surface");
        };
      }, [canvasElement, color]);
      return Story();
    },
  ],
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
