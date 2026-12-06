import type { Element, ElementContent, Root } from "hast";

declare module "hast" {
  interface ElementData {
    taskId?: string;
    taskLabel?: string;
  }
}

export function textContent(node: ElementContent): string {
  if (node.type === "text") return node.value;
  return node.type === "element" ? node.children.map(textContent).join("") : "";
}

function taskHash(label: string) {
  let hash = 2166136261;
  for (let index = 0; index < label.length; index++) {
    hash = Math.imul(hash ^ label.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function identifyTasks() {
  return (tree: Root) => {
    const occurrences = new Map<string, number>();

    function visit(parent: Root | Element) {
      for (const node of parent.children) {
        if (node.type !== "element") continue;
        const classes = node.properties.className;
        if (
          node.tagName === "li" &&
          Array.isArray(classes) &&
          classes.includes("task-list-item")
        ) {
          const label = node.children
            .filter(
              (child) =>
                child.type !== "element" ||
                !["ul", "ol"].includes(child.tagName),
            )
            .map(textContent)
            .join("")
            .trim()
            .replace(/\s+/g, " ");
          const hash = taskHash(label);
          const count = (occurrences.get(hash) ?? 0) + 1;
          occurrences.set(hash, count);
          node.data = {
            ...node.data,
            taskId: `${hash}-${count}`,
            taskLabel: label,
          };
        }
        visit(node);
      }
    }

    visit(tree);
  };
}
