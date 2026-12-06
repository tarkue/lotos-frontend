import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import React from "react";

export const QuestionBody = ({
  children,
  title,
}: {
  title?: string;
  children?: React.ReactNode;
}) => (
  <div className="w-full flex flex-col gap-3">
    {title && <MarkdownContent content={title} />}
    {children}
  </div>
);
