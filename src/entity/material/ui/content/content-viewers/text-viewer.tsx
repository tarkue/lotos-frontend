import { MarkdownContent } from "@/src/shared/ui/markdown-content";

export const MaterialTextViewer = ({
  content,
  materialId,
}: {
  content: string;
  materialId?: number;
}) => (
  <MarkdownContent
    allowH5p={materialId !== undefined}
    content={content}
    taskScope={materialId === undefined ? undefined : `material:${materialId}`}
  />
);
