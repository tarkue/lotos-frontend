import { useMemo, type ReactNode } from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Icon } from "../icon";
import { MarkdownContent } from "../markdown-content";
import { Button } from "../button";

const parser = unified()
  .use(remarkParse)
  .use(remarkFrontmatter)
  .use(remarkGfm)
  .use(remarkMath);

export interface BlockRange {
  start: number;
  suffixLength: number;
}

export function BlockList({
  value,
  allowH5p,
  edit,
  activeStart,
  editor,
}: {
  value: string;
  allowH5p?: boolean;
  edit: (range: BlockRange) => void;
  activeStart?: number;
  editor?: ReactNode;
}) {
  const blocks = useMemo(() => parser.parse(value).children, [value]);
  const definitions = blocks
    .filter((b) => b.type === "definition" || b.type === "footnoteDefinition")
    .map((b) => value.slice(b.position?.start.offset, b.position?.end.offset))
    .join("\n\n");

  if (!blocks.length) return null;

  return (
    <div className="space-y-2">
      {blocks.map((block, i) => {
        const start = block.position?.start.offset;
        const end = block.position?.end.offset;
        if (start === undefined || end === undefined) return null;
        if (start === activeStart) return <div key={start}>{editor}</div>;
        const source = value.slice(start, end);
        const sourceOnly = [
          "yaml",
          "definition",
          "footnoteDefinition",
          "html",
        ].includes(block.type);
        return (
          <div
            key={start}
            className="flex min-w-0 items-start gap-2 rounded-lg px-2 py-1 hover:bg-base-raised focus-within:bg-base-raised"
          >
            <div className="min-w-0 flex-1">
              {sourceOnly ? (
                <pre className="whitespace-pre-wrap break-words text-sm">
                  {source}
                </pre>
              ) : (
                <MarkdownContent
                  content={source + "\n\n" + definitions}
                  allowH5p={allowH5p}
                />
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="small"
              aria-label={`Редактировать блок ${i + 1}`}
              title="Редактировать блок"
              disabled={Boolean(editor)}
              onClick={() => edit({ start, suffixLength: value.length - end })}
            >
              <Icon glyph="change" color="dark-gray" size="16" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}
