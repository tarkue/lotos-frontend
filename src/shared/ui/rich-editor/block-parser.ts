import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { PhrasingContent } from "mdast";
import { isVisualLineBreak } from "../markdown-content/line-breaks";

export const blockParser = unified()
  .use(remarkParse)
  .use(remarkFrontmatter)
  .use(remarkGfm)
  .use(remarkMath);

function isVisualText(node: PhrasingContent): boolean {
  switch (node.type) {
    case "text":
    case "break":
    case "inlineCode":
      return true;
    case "html":
      return isVisualLineBreak(node.value);
    case "strong":
    case "emphasis":
    case "delete":
    case "link":
      return node.children.every(isVisualText);
    default:
      return false;
  }
}

export function canEditVisually(value: string) {
  if (!value.trim()) return true;
  const [block, ...rest] = blockParser.parse(value).children;
  return (
    !rest.length &&
    (block?.type === "paragraph" || block?.type === "heading") &&
    block.children.every(isVisualText)
  );
}
