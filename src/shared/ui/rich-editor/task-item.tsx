"use client";

import { TaskItem } from "@tiptap/extension-list";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { Checkbox } from "../checkbox";

function TaskItemView({ node, updateAttributes }: NodeViewProps) {
  const label = node.firstChild?.textContent.trim();

  return (
    <NodeViewWrapper className="flex items-start gap-2">
      <div
        contentEditable={false}
        className="mt-0.5 shrink-0"
        onMouseDown={(event) => event.preventDefault()}
      >
        <Checkbox
          aria-label={label || "Задача"}
          checked={Boolean(node.attrs.checked)}
          onChange={(event) =>
            updateAttributes({ checked: event.target.checked })
          }
        />
      </div>
      <NodeViewContent className="min-w-0 flex-1" />
    </NodeViewWrapper>
  );
}

export const EditorTaskItem = TaskItem.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TaskItemView, {
      as: "li",
      className: "list-none",
    });
  },
}).configure({ nested: true });
