import type { StorybookConfig } from "@storybook/nextjs-vite";

const config: StorybookConfig = {
  framework: "@storybook/nextjs-vite",
  stories: ["../stories/**/*.mdx", "../stories/**/*.stories.tsx"],
  addons: ["@storybook/addon-docs"],
  staticDirs: ["../public", { from: "../stories/static", to: "/fixtures" }],
  viteFinal(config) {
    config.plugins ??= [];
    config.plugins.push({
      name: "lotos-preview-language",
      transformIndexHtml(html, { path }) {
        // Storybook applies an explicit parameters.htmlLang to the story root.
        if (path !== "/iframe.html") return html;
        return html.replace('<html lang="en">', '<html lang="ru">');
      },
    });
    return config;
  },
};

export default config;
