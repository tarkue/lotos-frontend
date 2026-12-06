import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { RootContent } from "mdast";
import { isVisualLineBreak } from "../markdown-content/line-breaks";

export const blockParser = unified()
  .use(remarkParse)
  .use(remarkFrontmatter)
  .use(remarkGfm)
  .use(remarkMath);

// Keep legacy constructs that cannot round-trip through the visual editor intact.
export function canEditVisually(node: RootContent): boolean {
  switch (node.type) {
    case "html":
      return isVisualLineBreak(node.value);
    case "definition":
    case "footnoteReference":
    case "footnoteDefinition":
    case "imageReference":
    case "linkReference":
    case "yaml":
      return false;
    default:
      return !("children" in node) || node.children.every(canEditVisually);
  }
}

export function parseEditorBlocks(value: string, offset = 0) {
  return blockParser.parse(value).children.flatMap((node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    return start === undefined || end === undefined
      ? []
      : [
          {
            node,
            start: start + offset,
            end: end + offset,
            source: value.slice(start, end),
          },
        ];
  });
}
