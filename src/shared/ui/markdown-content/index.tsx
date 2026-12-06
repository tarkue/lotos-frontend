import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { Table } from "../table/table";
import { activityIdPattern } from "./activity-id";
import { H5pActivity } from "./h5p";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github.css";

export function MarkdownContent({
  content,
  allowH5p = false,
}: {
  content: string;
  allowH5p?: boolean;
}) {
  return (
    <div className="markdown-content min-w-0 w-full">
      <Markdown
        skipHtml
        remarkPlugins={[remarkFrontmatter, remarkGfm, remarkMath, remarkBreaks]}
        rehypePlugins={[
          [rehypeKatex, { trust: false, maxExpand: 500, maxSize: 20 }],
          [rehypeHighlight, { detect: false, plainText: ["h5p"] }],
        ]}
        components={{
          table: ({ children }) => <Table>{children}</Table>,
          pre: ({ node, children }) => {
            const code = node?.children[0];
            if (code?.type === "element" && code.tagName === "code") {
              const classes = code.properties.className;
              const language =
                Array.isArray(classes) &&
                classes.find(
                  (c) => typeof c === "string" && c.startsWith("language-"),
                );
              const text = code.children[0];
              if (
                allowH5p &&
                language === "language-h5p" &&
                text?.type === "text"
              ) {
                const id = text.value.trim();
                return activityIdPattern.test(id) ? (
                  <H5pActivity key={id} id={id} />
                ) : (
                  <p>Некорректный идентификатор упражнения H5P.</p>
                );
              }
              if (typeof language === "string")
                return (
                  <figure className="my-3">
                    <figcaption className="text-xs font-medium text-dark-gray">
                      {language.slice(9)}
                    </figcaption>
                    <pre>{children}</pre>
                  </figure>
                );
            }
            return <pre>{children}</pre>;
          },
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
