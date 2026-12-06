import { MarkdownContent } from "@/src/shared/ui/markdown-content";

export const MaterialTextViewer = ({
  content,
  materialId,
}: {
  content: string;
  materialId: number;
}) => (
  <MarkdownContent
    allowH5p
    content={content}
    taskScope={`material:${materialId}`}
  />
);
