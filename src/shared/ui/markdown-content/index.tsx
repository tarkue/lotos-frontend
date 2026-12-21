import { FileImage } from "../private-file";
import Markdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { identifyTasks, textContent } from "./task-identity";
import { TaskProgress } from "./task-progress";
import { NumberedCode } from "./numbered-code";
import { Checkbox } from "../checkbox";
import { Table } from "../table/table";
import { parseH5p } from "./h5p-value";
import { H5pActivity } from "./h5p";
import { remarkVisualLineBreaks } from "./line-breaks";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github.css";

function imageRenderer(
  editor = false,
  draggable = false,
): NonNullable<Components["img"]> {
  return function MarkdownImage({ src, alt, title }) {
    return (
      <FileImage
        src={src}
        alt={alt}
        title={title}
        tabIndex={editor ? 0 : undefined}
        draggable={editor ? draggable : undefined}
      />
    );
  };
}
const readImage = imageRenderer();
const editImage = imageRenderer(true);
const dragImage = imageRenderer(true, true);

export function MarkdownContent({
  content,
  allowH5p = false,
  autoOpenH5p = true,
  editorImages = false,
  draggableImages = false,
  taskScope,
  h5pContext,
}: {
  content: string;
  allowH5p?: boolean;
  autoOpenH5p?: boolean;
  editorImages?: boolean;
  draggableImages?: boolean;
  taskScope?: string;
  h5pContext?: { courseId: number; homeworkId: number };
}) {
  return (
    <div className="markdown-content min-w-0 w-full">
      <Markdown
        skipHtml
        remarkPlugins={[
          remarkFrontmatter,
          remarkGfm,
          remarkMath,
          remarkBreaks,
          remarkVisualLineBreaks,
        ]}
        rehypePlugins={[
          [rehypeKatex, { trust: false, maxExpand: 500, maxSize: 20 }],
          [rehypeHighlight, { detect: false, plainText: ["h5p"] }],
          ...(taskScope ? [identifyTasks] : []),
        ]}
        components={{
          table: ({ children }) => <Table>{children}</Table>,
          img: editorImages
            ? draggableImages
              ? dragImage
              : editImage
            : readImage,
          input: () => null,
          li: ({ node, children, ...props }) => {
            const first = node?.children.find(
              (child) => child.type === "element",
            );
            const checkbox =
              first?.tagName === "p"
                ? first.children.find((child) => child.type === "element")
                : first;

            const taskId = node?.data?.taskId;
            const taskLabel = node?.data?.taskLabel;
            const label =
              typeof taskLabel === "string" && taskLabel ? taskLabel : "Задача";
            return (
              <li {...props}>
                {checkbox?.tagName === "input" &&
                checkbox.properties.type === "checkbox" ? (
                  <div className="flex items-start gap-2">
                    {taskScope && typeof taskId === "string" ? (
                      <TaskProgress
                        key={`${taskScope}:${taskId}`}
                        scope={taskScope}
                        task={taskId}
                        label={label}
                        initialChecked={Boolean(checkbox.properties.checked)}
                      />
                    ) : (
                      <Checkbox
                        aria-label="Задача"
                        checked={Boolean(checkbox.properties.checked)}
                        disabled
                        className="mt-0.5 shrink-0 cursor-default [&_label]:cursor-default"
                      />
                    )}
                    <div className="min-w-0 flex-1">{children}</div>
                  </div>
                ) : (
                  children
                )}
              </li>
            );
          },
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
                const activity = parseH5p(text.value);
                return activity ? (
                  <H5pActivity
                    key={text.value}
                    activity={activity}
                    autoOpen={autoOpenH5p}
                    context={h5pContext}
                  />
                ) : (
                  <p>Не удалось прочитать упражнение H5P.</p>
                );
              }
              return (
                <NumberedCode
                  language={
                    typeof language === "string" ? language.slice(9) : undefined
                  }
                  source={textContent(code)}
                >
                  {children}
                </NumberedCode>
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
