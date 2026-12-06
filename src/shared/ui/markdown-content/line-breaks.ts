import type { Root } from "mdast";
import type { Parent } from "unist";

export const visualLineBreak = "<br />";

export function isVisualLineBreak(value: string) {
  return /^<br ?\/?>$/i.test(value);
}

const phrasing = new Set([
  "paragraph",
  "heading",
  "emphasis",
  "strong",
  "delete",
  "link",
  "tableCell",
]);

export function remarkVisualLineBreaks() {
  return (tree: Root) => {
    function visit(parent: Parent) {
      parent.children.forEach((node, index) => {
        if (
          phrasing.has(parent.type) &&
          node.type === "html" &&
          "value" in node &&
          typeof node.value === "string" &&
          isVisualLineBreak(node.value)
        ) {
          parent.children[index] = { type: "break" };
        } else if ("children" in node) {
          visit(node as Parent);
        }
      });
    }
    visit(tree);
  };
}
